import { searchKnowledgeDocuments } from "../userData.js";

export type RetrievedKnowledge = {
  title: string;
  source: string;
  text: string;
  score: number;
};

type KnowledgeSearch = typeof searchKnowledgeDocuments;

export class KnowledgeConnector {
  constructor(
    private readonly searchDocuments: KnowledgeSearch =
      searchKnowledgeDocuments
  ) {}

  async search(
    userId: string,
    query: string,
    limit = 5
  ): Promise<RetrievedKnowledge[]> {
    const documents = await this.searchDocuments(
      userId,
      query,
      limit
    );

    return documents.map((item) => ({
      title: item.title,
      source: item.id,
      text: item.content,
      score: Number(item.relevance ?? 1)
    }));
  }
}
