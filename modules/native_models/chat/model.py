"""Small causal decoder-only Transformer for LAZAYNOVA CHAT."""
import torch
import torch.nn as nn
import torch.nn.functional as F


class ChatAttention(nn.Module):
    def __init__(self, config):
        super().__init__()
        dim = int(config["d_model"])
        heads = int(config["n_heads"])
        if heads < 1 or dim < 1 or dim % heads:
            raise ValueError("Invalid attention dimensions")
        self.heads = heads
        self.head_dim = dim // heads
        self.qkv = nn.Linear(dim, 3 * dim)
        self.proj = nn.Linear(dim, dim)
        self.dropout = nn.Dropout(float(config["dropout"]))

    def forward(self, x):
        batch, length, dim = x.shape
        q, k, v = self.qkv(x).chunk(3, dim=-1)

        def split(t):
            return t.view(batch, length, self.heads, self.head_dim).transpose(1, 2)

        q, k, v = split(q), split(k), split(v)
        scores = (q @ k.transpose(-2, -1)) * (self.head_dim ** -0.5)
        causal = torch.ones(
            length, length, device=x.device, dtype=torch.bool
        ).tril()
        scores = scores.masked_fill(
            ~causal, torch.finfo(scores.dtype).min
        )
        weights = self.dropout(F.softmax(scores, dim=-1))
        output = weights @ v
        output = output.transpose(1, 2).contiguous().view(batch, length, dim)
        return self.proj(output)


class ChatBlock(nn.Module):
    def __init__(self, config):
        super().__init__()
        dim = int(config["d_model"])
        self.norm1 = nn.LayerNorm(dim)
        self.attention = ChatAttention(config)
        self.norm2 = nn.LayerNorm(dim)
        self.ff = nn.Sequential(
            nn.Linear(dim, int(config["ff_dim"])),
            nn.GELU(),
            nn.Linear(int(config["ff_dim"]), dim),
            nn.Dropout(float(config["dropout"])),
        )

    def forward(self, x):
        x = x + self.attention(self.norm1(x))
        return x + self.ff(self.norm2(x))


class LazaynovaChat(nn.Module):
    def __init__(self, config):
        super().__init__()
        self.config = dict(config)
        required = (
            "vocab_size", "d_model", "n_heads",
            "n_layers", "ff_dim", "context_length",
        )
        if any(k not in config for k in required):
            raise ValueError("Missing model configuration field")

        vocab = int(config["vocab_size"])
        dim = int(config["d_model"])
        heads = int(config["n_heads"])
        layers = int(config["n_layers"])
        context = int(config["context_length"])
        hidden = int(config["ff_dim"])
        dropout = float(config.get("dropout", 0.0))

        if min(vocab, dim, heads, layers, context, hidden) < 1:
            raise ValueError("Model dimensions must be positive")
        if dim % heads:
            raise ValueError("d_model must be divisible by n_heads")
        if not 0.0 <= dropout < 1.0:
            raise ValueError("dropout must be in [0, 1)")

        self.token_embedding = nn.Embedding(vocab, dim)
        self.position_embedding = nn.Embedding(context, dim)
        self.blocks = nn.ModuleList(
            [ChatBlock(config) for _ in range(layers)]
        )
        self.final_norm = nn.LayerNorm(dim)
        self.lm_head = nn.Linear(dim, vocab, bias=False)
        self.apply(self._init_weights)
        # Tie weights only after initialization to avoid initializing
        # the shared embedding parameter twice.
        self.lm_head.weight = self.token_embedding.weight

    @staticmethod
    def _init_weights(module):
        if isinstance(module, (nn.Linear, nn.Embedding)):
            nn.init.normal_(module.weight, mean=0.0, std=0.02)
            if isinstance(module, nn.Linear) and module.bias is not None:
                nn.init.zeros_(module.bias)

    def forward(self, input_ids, targets=None):
        if input_ids.ndim != 2:
            raise ValueError("input_ids must have shape [batch, sequence]")
        if input_ids.shape[1] < 1:
            raise ValueError("Empty input sequence")
        if input_ids.shape[1] > int(self.config["context_length"]):
            raise ValueError("Sequence exceeds configured context")
        if input_ids.min().item() < 0:
            raise ValueError("Negative token id")
        if input_ids.max().item() >= int(self.config["vocab_size"]):
            raise ValueError("Token id outside vocabulary")

        positions = torch.arange(input_ids.shape[1], device=input_ids.device)
        x = self.token_embedding(input_ids)
        x = x + self.position_embedding(positions)[None, :, :]

        for block in self.blocks:
            x = block(x)

        logits = self.lm_head(self.final_norm(x))
        loss = None

        if targets is not None:
            if targets.shape != input_ids.shape:
                raise ValueError("Target shape must match input shape")
            valid = targets.ne(0)
            if not valid.any():
                raise ValueError("No assistant target tokens")
            if targets.min().item() < 0 or targets.max().item() >= int(
                self.config["vocab_size"]
            ):
                raise ValueError("Target token outside vocabulary")
            loss = F.cross_entropy(
                logits.reshape(-1, logits.size(-1)),
                targets.reshape(-1),
                ignore_index=0,
            )

        return logits, loss

    def parameter_count(self):
        return sum(p.numel() for p in self.parameters())
