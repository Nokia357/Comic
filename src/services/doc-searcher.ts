import { SdkDocEntry, PluginType } from '../types/plugin-types.js';
import { DocIndexer } from './doc-indexer.js';

/**
 * 搜索结果项
 */
export interface SearchResult {
  doc: SdkDocEntry;
  score: number;
  matchedTerms: string[];
  highlights: string[];
}

/**
 * SDK文档检索服务
 * 支持关键词搜索、插件类型过滤、相关性排序
 */
export class DocSearcher {
  constructor(private indexer: DocIndexer) {}

  /**
   * 搜索SDK文档
   * @param query 搜索关键词
   * @param pluginType 可选的插件类型过滤
   * @param maxResults 最大返回数
   */
  async search(query: string, pluginType?: string, maxResults: number = 10): Promise<SearchResult[]> {
    await this.indexer.initialize();

    const terms = this.extractSearchTerms(query);
    const scoreMap = new Map<string, { score: number; matchedTerms: string[] }>();
    const invertedIndex = this.indexer.getInvertedIndex();

    // 在倒排索引中搜索每个词
    for (const term of terms) {
      // 精确匹配
      const exactMatches = invertedIndex.get(term.toLowerCase()) || [];
      for (const entry of exactMatches) {
        if (!scoreMap.has(entry.docId)) {
          scoreMap.set(entry.docId, { score: 0, matchedTerms: [] });
        }
        const item = scoreMap.get(entry.docId)!;
        item.score += entry.score;
        if (!item.matchedTerms.includes(term)) {
          item.matchedTerms.push(term);
        }
      }

      // 前缀匹配
      for (const [indexTerm, entries] of invertedIndex) {
        if (indexTerm.startsWith(term.toLowerCase()) && indexTerm !== term.toLowerCase()) {
          for (const entry of entries) {
            if (!scoreMap.has(entry.docId)) {
              scoreMap.set(entry.docId, { score: 0, matchedTerms: [] });
            }
            const item = scoreMap.get(entry.docId)!;
            item.score += entry.score * 0.5; // 前缀匹配分数减半
            if (!item.matchedTerms.includes(term)) {
              item.matchedTerms.push(term);
            }
          }
        }
      }
    }

    // 构建结果列表
    let results: SearchResult[] = [];
    for (const [docId, { score, matchedTerms }] of scoreMap) {
      const doc = this.indexer.getDoc(docId);
      if (!doc) continue;

      // 插件类型过滤
      if (pluginType) {
        const targetType = pluginType as PluginType;
        if (doc.relatedPluginTypes.length > 0 && !doc.relatedPluginTypes.includes(targetType)) {
          continue;
        }
      }

      // 多词匹配加分
      const multiTermBonus = matchedTerms.length > 1 ? matchedTerms.length * 2 : 0;

      results.push({
        doc,
        score: score + multiTermBonus,
        matchedTerms,
        highlights: this.generateHighlights(doc, matchedTerms)
      });
    }

    // 按分数排序并截取
    results.sort((a, b) => b.score - a.score);
    return results.slice(0, maxResults);
  }

  /**
   * 按插件类型获取相关SDK文档
   */
  async getDocsByPluginType(pluginType: PluginType, maxResults: number = 20): Promise<SdkDocEntry[]> {
    await this.indexer.initialize();

    const allDocs = this.indexer.getAllDocs();
    return allDocs
      .filter(doc => doc.relatedPluginTypes.includes(pluginType))
      .slice(0, maxResults);
  }

  /**
   * 按类名精确查找
   */
  async findByClassName(className: string): Promise<SdkDocEntry | undefined> {
    await this.indexer.initialize();

    const allDocs = this.indexer.getAllDocs();
    return allDocs.find(doc =>
      doc.className.toLowerCase() === className.toLowerCase()
    );
  }

  /**
   * 提取搜索词（支持中英文混合）
   */
  private extractSearchTerms(query: string): string[] {
    const terms: string[] = [];

    // 英文单词/标识符
    const englishTerms = query.match(/[a-zA-Z_]\w{1,}/g) || [];
    terms.push(...englishTerms);

    // 中文词组（2-4字）
    const chineseTerms = query.match(/[\u4e00-\u9fa5]{2,4}/g) || [];
    terms.push(...chineseTerms);

    // 驼峰命名拆分
    for (const term of [...englishTerms]) {
      const camelParts = term.replace(/([a-z])([A-Z])/g, '$1 $2').split(' ');
      if (camelParts.length > 1) {
        terms.push(...camelParts.filter(p => p.length >= 2));
      }
    }

    return [...new Set(terms)];
  }

  /**
   * 生成搜索结果高亮片段
   */
  private generateHighlights(doc: SdkDocEntry, matchedTerms: string[]): string[] {
    const highlights: string[] = [];

    // 类名匹配
    for (const term of matchedTerms) {
      if (doc.className.toLowerCase().includes(term.toLowerCase())) {
        highlights.push(`类名: ${doc.className}`);
      }
    }

    // 方法名匹配
    for (const method of doc.methods) {
      for (const term of matchedTerms) {
        if (method.name.toLowerCase().includes(term.toLowerCase())) {
          highlights.push(`方法: ${method.returnType} ${method.name}(${method.parameters.map(p => p.type + ' ' + p.name).join(', ')})`);
        }
      }
    }

    // 描述匹配
    for (const term of matchedTerms) {
      const idx = doc.description.toLowerCase().indexOf(term.toLowerCase());
      if (idx >= 0) {
        const start = Math.max(0, idx - 20);
        const end = Math.min(doc.description.length, idx + term.length + 40);
        highlights.push(`...${doc.description.substring(start, end)}...`);
      }
    }

    return highlights.slice(0, 5);
  }

  /**
   * 获取索引统计
   */
  async getStats(): Promise<{ totalDocs: number; totalTerms: number }> {
    await this.indexer.initialize();
    const stats = this.indexer.getStats();
    return { totalDocs: stats.totalDocs, totalTerms: stats.totalTerms };
  }
}
