import * as fs from 'fs';
import * as path from 'path';
import { SdkDocEntry, MethodInfo, PluginType } from '../types/plugin-types.js';

/**
 * 文档索引项
 */
interface IndexEntry {
  docId: string;
  term: string;
  field: 'className' | 'methodName' | 'description' | 'packageName';
  score: number;
}

/**
 * SDK文档索引器
 * 支持 Markdown / HTML / 纯文本 混合格式文档的解析与索引构建
 */
export class DocIndexer {
  private docs: Map<string, SdkDocEntry> = new Map();
  private invertedIndex: Map<string, IndexEntry[]> = new Map();
  private initialized = false;

  constructor(
    private sdkDocsPath: string,
    private classDocsPath: string
  ) {}

  /**
   * 初始化索引（延迟加载）
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;

    await this.indexSdkDocs();
    await this.indexClassDocs();
    this.initialized = true;
  }

  /**
   * 索引SDK文档目录（70+份文档）
   */
  private async indexSdkDocs(): Promise<void> {
    if (!fs.existsSync(this.sdkDocsPath)) {
      console.error(`SDK文档目录不存在: ${this.sdkDocsPath}`);
      return;
    }

    const files = this.getFilesRecursively(this.sdkDocsPath);
    for (const file of files) {
      try {
        const content = fs.readFileSync(file, 'utf-8');
        const ext = path.extname(file).toLowerCase();
        let docEntry: SdkDocEntry | null = null;

        switch (ext) {
          case '.md':
          case '.markdown':
            docEntry = this.parseMarkdownDoc(file, content);
            break;
          case '.html':
          case '.htm':
            docEntry = this.parseHtmlDoc(file, content);
            break;
          case '.txt':
          case '.json':
            docEntry = this.parsePlainDoc(file, content);
            break;
          default:
            // 尝试作为纯文本解析
            docEntry = this.parsePlainDoc(file, content);
        }

        if (docEntry) {
          this.docs.set(docEntry.id, docEntry);
          this.addToIndex(docEntry);
        }
      } catch (err) {
        console.error(`解析文档失败: ${file}`, err);
      }
    }
  }

  /**
   * 索引外部SDK类文档（2429个类）
   */
  private async indexClassDocs(): Promise<void> {
    if (!fs.existsSync(this.classDocsPath)) {
      console.error(`SDK类文档目录不存在: ${this.classDocsPath}`);
      return;
    }

    const files = this.getFilesRecursively(this.classDocsPath);
    for (const file of files) {
      try {
        const content = fs.readFileSync(file, 'utf-8');
        const docEntry = this.parseClassDoc(file, content);
        if (docEntry) {
          this.docs.set(docEntry.id, docEntry);
          this.addToIndex(docEntry);
        }
      } catch (err) {
        console.error(`解析类文档失败: ${file}`, err);
      }
    }
  }

  /**
   * 解析 Markdown 格式文档
   */
  private parseMarkdownDoc(filePath: string, content: string): SdkDocEntry | null {
    const fileName = path.basename(filePath, path.extname(filePath));
    const id = `sdk_${fileName}`;

    // 提取标题
    const titleMatch = content.match(/^#\s+(.+)$/m);
    const className = titleMatch ? titleMatch[1].trim() : fileName;

    // 提取包名
    const packageMatch = content.match(/(?:package|包名|命名空间)[：:\s]+([a-zA-Z_][\w.]*)/i);
    const packageName = packageMatch ? packageMatch[1] : 'kd.bos.plugin';

    // 提取方法信息
    const methods = this.extractMethodsFromMarkdown(content);

    // 提取描述
    const descMatch = content.match(/^(?:##?\s*(?:描述|说明|概述|Description))\s*\n([\s\S]*?)(?=\n#|\n$)/m);
    const description = descMatch ? descMatch[1].trim().substring(0, 500) : content.substring(0, 200);

    // 推断关联的插件类型
    const relatedPluginTypes = this.inferPluginTypes(content, className);

    return {
      id,
      className,
      packageName,
      methods,
      description,
      relatedPluginTypes,
      source: filePath
    };
  }

  /**
   * 解析 HTML 格式文档
   */
  private parseHtmlDoc(filePath: string, content: string): SdkDocEntry | null {
    const fileName = path.basename(filePath, path.extname(filePath));
    const id = `sdk_${fileName}`;

    // 简单HTML解析（去除标签提取文本）
    const textContent = content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

    // 提取标题
    const titleMatch = content.match(/<title[^>]*>([^<]+)<\/title>/i)
      || content.match(/<h1[^>]*>([^<]+)<\/h1>/i);
    const className = titleMatch ? titleMatch[1].trim() : fileName;

    // 提取类定义
    const classMatch = textContent.match(/(?:class|interface|类)\s+([A-Z]\w+)/);
    const actualClassName = classMatch ? classMatch[1] : className;

    // 提取包名
    const packageMatch = textContent.match(/(?:package|包)\s+([a-zA-Z_][\w.]*)/);
    const packageName = packageMatch ? packageMatch[1] : 'kd.bos.plugin';

    // 提取方法
    const methods = this.extractMethodsFromText(textContent);

    const relatedPluginTypes = this.inferPluginTypes(textContent, actualClassName);

    return {
      id,
      className: actualClassName,
      packageName,
      methods,
      description: textContent.substring(0, 500),
      relatedPluginTypes,
      source: filePath
    };
  }

  /**
   * 解析纯文本/JSON格式文档
   */
  private parsePlainDoc(filePath: string, content: string): SdkDocEntry | null {
    const fileName = path.basename(filePath, path.extname(filePath));
    const id = `sdk_${fileName}`;
    const ext = path.extname(filePath).toLowerCase();

    if (ext === '.json') {
      try {
        const jsonData = JSON.parse(content);
        return {
          id,
          className: jsonData.className || jsonData.name || fileName,
          packageName: jsonData.packageName || jsonData.package || 'kd.bos.plugin',
          methods: (jsonData.methods || []).map((m: any) => ({
            name: m.name || '',
            returnType: m.returnType || 'void',
            parameters: (m.parameters || m.params || []).map((p: any) => ({
              name: p.name || '',
              type: p.type || 'Object',
              description: p.description || p.desc || ''
            })),
            description: m.description || m.desc || ''
          })),
          description: jsonData.description || jsonData.desc || '',
          relatedPluginTypes: this.inferPluginTypes(JSON.stringify(jsonData), jsonData.className || fileName),
          source: filePath
        };
      } catch {
        // JSON解析失败，按纯文本处理
      }
    }

    const classMatch = content.match(/(?:class|interface)\s+([A-Z]\w+)/);
    const className = classMatch ? classMatch[1] : fileName;

    return {
      id,
      className,
      packageName: 'kd.bos.plugin',
      methods: this.extractMethodsFromText(content),
      description: content.substring(0, 500),
      relatedPluginTypes: this.inferPluginTypes(content, className),
      source: filePath
    };
  }

  /**
   * 解析SDK类专用文档
   */
  private parseClassDoc(filePath: string, content: string): SdkDocEntry | null {
    const fileName = path.basename(filePath, path.extname(filePath));
    const ext = path.extname(filePath).toLowerCase();

    // 尝试JSON格式
    if (ext === '.json') {
      return this.parsePlainDoc(filePath, content);
    }

    // Markdown或文本格式
    if (ext === '.md' || ext === '.markdown') {
      return this.parseMarkdownDoc(filePath, content);
    }

    return this.parsePlainDoc(filePath, content);
  }

  /**
   * 从 Markdown 内容中提取方法信息
   */
  private extractMethodsFromMarkdown(content: string): MethodInfo[] {
    const methods: MethodInfo[] = [];

    // 匹配方法签名模式：### methodName 或 `returnType methodName(params)`
    const methodPatterns = [
      /###\s+(\w+)\s*\((.*?)\)\s*(?::\s*(\w+))?/g,
      /`(\w+)\s+(\w+)\s*\((.*?)\)`/g,
      /(?:public|protected)\s+(\w+)\s+(\w+)\s*\((.*?)\)/g
    ];

    for (const pattern of methodPatterns) {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        if (pattern === methodPatterns[0]) {
          methods.push({
            name: match[1],
            returnType: match[3] || 'void',
            parameters: this.parseParameterString(match[2]),
            description: ''
          });
        } else {
          methods.push({
            name: match[2] || match[1],
            returnType: match[1] || 'void',
            parameters: this.parseParameterString(match[3] || match[2] || ''),
            description: ''
          });
        }
      }
    }

    return methods;
  }

  /**
   * 从纯文本中提取方法信息
   */
  private extractMethodsFromText(content: string): MethodInfo[] {
    const methods: MethodInfo[] = [];
    const pattern = /(?:public|protected|private)?\s*(?:static\s+)?(\w+)\s+(\w+)\s*\(([^)]*)\)/g;

    let match;
    while ((match = pattern.exec(content)) !== null) {
      methods.push({
        name: match[2],
        returnType: match[1],
        parameters: this.parseParameterString(match[3]),
        description: ''
      });
    }

    return methods;
  }

  /**
   * 解析参数字符串
   */
  private parseParameterString(paramStr: string): { name: string; type: string; description: string }[] {
    if (!paramStr.trim()) return [];

    return paramStr.split(',').map(p => {
      const parts = p.trim().split(/\s+/);
      if (parts.length >= 2) {
        return { name: parts[parts.length - 1], type: parts.slice(0, -1).join(' '), description: '' };
      }
      return { name: parts[0] || '', type: 'Object', description: '' };
    }).filter(p => p.name);
  }

  /**
   * 推断文档关联的插件类型
   */
  private inferPluginTypes(content: string, className: string): PluginType[] {
    const types: PluginType[] = [];
    const lowerContent = (content + ' ' + className).toLowerCase();

    const typeKeywords: [PluginType, string[]][] = [
      [PluginType.Form, ['form', '表单', 'abstractformplugin', 'billplugin']],
      [PluginType.List, ['list', '列表', 'abstractlistplugin', '序时簿']],
      [PluginType.BaseData, ['basedata', '基础资料', 'abstractbasedataplugin']],
      [PluginType.Workflow, ['workflow', '工作流', '审批', 'abstractworkflow']],
      [PluginType.Report, ['report', '报表', 'abstractreport']],
      [PluginType.Service, ['service', '服务', 'abstractservice']],
      [PluginType.Operation, ['operation', '操作', 'abstractoperation']],
      [PluginType.Validator, ['validator', '校验', 'abstractvalidator']],
      [PluginType.Convert, ['convert', '转换', 'abstractconvert']],
      [PluginType.Schedule, ['schedule', '定时', '调度', 'abstractschedule']]
    ];

    for (const [type, keywords] of typeKeywords) {
      if (keywords.some(kw => lowerContent.includes(kw))) {
        types.push(type);
      }
    }

    return types;
  }

  /**
   * 递归获取目录下所有文件
   */
  private getFilesRecursively(dir: string): string[] {
    const files: string[] = [];
    if (!fs.existsSync(dir)) return files;

    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        files.push(...this.getFilesRecursively(fullPath));
      } else if (entry.isFile() && !entry.name.startsWith('.')) {
        files.push(fullPath);
      }
    }
    return files;
  }

  /**
   * 将文档添加到倒排索引
   */
  private addToIndex(doc: SdkDocEntry): void {
    // 索引类名
    this.addTermToIndex(doc.className.toLowerCase(), { docId: doc.id, term: doc.className.toLowerCase(), field: 'className', score: 10 });

    // 索引包名各段
    for (const segment of doc.packageName.split('.')) {
      this.addTermToIndex(segment.toLowerCase(), { docId: doc.id, term: segment.toLowerCase(), field: 'packageName', score: 3 });
    }

    // 索引方法名
    for (const method of doc.methods) {
      this.addTermToIndex(method.name.toLowerCase(), { docId: doc.id, term: method.name.toLowerCase(), field: 'methodName', score: 8 });
    }

    // 索引描述中的关键词
    const descWords = this.tokenize(doc.description);
    for (const word of descWords) {
      this.addTermToIndex(word, { docId: doc.id, term: word, field: 'description', score: 1 });
    }
  }

  private addTermToIndex(term: string, entry: IndexEntry): void {
    if (!this.invertedIndex.has(term)) {
      this.invertedIndex.set(term, []);
    }
    this.invertedIndex.get(term)!.push(entry);
  }

  /**
   * 简单分词（支持中英文）
   */
  private tokenize(text: string): string[] {
    const words: string[] = [];
    // 英文单词
    const englishWords = text.match(/[a-zA-Z_]\w{2,}/g) || [];
    words.push(...englishWords.map(w => w.toLowerCase()));
    // 中文分词（按2-4字切分）
    const chineseChars = text.match(/[\u4e00-\u9fa5]{2,4}/g) || [];
    words.push(...chineseChars);
    return [...new Set(words)];
  }

  /**
   * 获取所有已索引文档
   */
  getAllDocs(): SdkDocEntry[] {
    return Array.from(this.docs.values());
  }

  /**
   * 通过ID获取文档
   */
  getDoc(id: string): SdkDocEntry | undefined {
    return this.docs.get(id);
  }

  /**
   * 获取倒排索引用于搜索
   */
  getInvertedIndex(): Map<string, IndexEntry[]> {
    return this.invertedIndex;
  }

  /**
   * 获取索引统计信息
   */
  getStats(): { totalDocs: number; totalTerms: number; sdkDocs: number; classDocs: number } {
    let sdkDocs = 0;
    let classDocs = 0;
    for (const doc of this.docs.values()) {
      if (doc.id.startsWith('sdk_')) sdkDocs++;
      else classDocs++;
    }
    return {
      totalDocs: this.docs.size,
      totalTerms: this.invertedIndex.size,
      sdkDocs,
      classDocs
    };
  }
}
