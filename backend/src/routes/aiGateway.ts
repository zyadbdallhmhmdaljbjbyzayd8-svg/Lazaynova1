import { Router, Request, Response } from "express";
import * as path from "path";
import { execSync } from "child_process";

const aiGatewayRouter = Router();

function getAuthenticatedUserId(
  req: Request,
  res: Response
): string | null {
  const userId = res.locals.userId;

  if (!userId) {
    res.status(401).json({
      error: "Authentication required"
    });

    return null;
  }

  return String(userId);
}

const handleMultimodalAction = (
  action: string,
  req: Request,
  res: Response
) => {
  const userId = getAuthenticatedUserId(req, res);

  if (!userId) {
    return;
  }

  const prompt =
    typeof req.body?.prompt === "string"
      ? req.body.prompt
      : "";

  try {
    const scriptPath = path.join(
      __dirname,
      "../../../../native_ai/multimodal_hub.py"
    );

    const result = execSync(
      `python3 "${scriptPath}"`,
      {
        input: JSON.stringify({
          action,
          user_id: userId,
          prompt
        }),
        encoding: "utf-8",
        timeout: 30000
      }
    );

    const payload = JSON.parse(result) as {
      status?: string;
      message?: string;
    };

    const httpStatus =
      payload.status === "NOT_IMPLEMENTED" ? 501 :
      payload.status === "ERROR" ? 400 :
      payload.status === "SUCCESS" ? 200 : 502;

    return res.status(httpStatus).json(payload);
  } catch (error: any) {
    return res.status(500).json({
      error: `Action ${action} failed`,
      details: error?.message ?? "Unknown error"
    });
  }
};

aiGatewayRouter.post(
  "/v1/chat/completions",
  async (req: Request, res: Response) => {
    const userId =
      getAuthenticatedUserId(req, res);

    if (!userId) {
      return;
    }

    return res.status(503).json({
      error:
        "Native inference engine is not connected yet"
    });
  }
);

aiGatewayRouter.post(
  "/v1/images/generations",
  (req, res) =>
    handleMultimodalAction(
      "image",
      req,
      res
    )
);

aiGatewayRouter.post(
  "/v1/video/generations",
  (req, res) =>
    handleMultimodalAction(
      "video",
      req,
      res
    )
);

aiGatewayRouter.post(
  "/v1/media/music",
  (req, res) =>
    handleMultimodalAction(
      "music",
      req,
      res
    )
);

aiGatewayRouter.post(
  "/v1/deep/research",
  (req, res) =>
    handleMultimodalAction(
      "research",
      req,
      res
    )
);

aiGatewayRouter.post(
  "/v1/telecom/call",
  (req: Request, res: Response) => {
    const userId =
      getAuthenticatedUserId(req, res);

    if (!userId) {
      return;
    }

    return res.status(501).json({
      error:
        "Telecom engine not implemented"
    });
  }
);

export default aiGatewayRouter;

