import * as path from 'path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { PluginAnalyzer, PLUGIN_TYPE_REGISTRY } from './services/plugin-analyzer.js';
import { DocIndexer } from './services/doc-indexer.js';
import { DocSearcher } from './services/doc-searcher.js';
import { CodeGenerator } from './services/code-generator.js';
import { CompilerService } from './services/compiler.js';
import { PluginType } from './types/plugin-types.js';

// 项目根目录
const PROJECT_ROOT = path.resolve(__dirname, '..');
const DOCS_SDK_PATH = path.join(PROJECT_ROOT, 'docs', 'sdk');
const DOCS_CLASSES_PATH = path.join(PROJECT_ROOT, 'docs', 'classes');
const TEMPLATES_PATH = path.join(PROJECT_ROOT, 'templates');
const OUTPUT_PATH = path.join(PROJECT_ROOT, 'output');
const LIB_PATH = 'D:\\库';

export function createServer(): McpServer {
  const server = new McpServer({
    name: 'kingdee-cosmic-plugin-generator',
    version: '1.0.0',
  });

  // 初始化服务
  const pluginAnalyzer = new PluginAnalyzer();
  const docIndexer = new DocIndexer(DOCS_SDK_PATH, DOCS_CLASSES_PATH);
  const docSearcher = new DocSearcher(docIndexer);
  const codeGenerator = new CodeGenerator(OUTPUT_PATH, TEMPLATES_PATH);
  const compilerService = new CompilerService(LIB_PATH);

  // ===================== MCP Tools =====================

  // Tool 1: analyze_plugin_type - 分析插件类型
  server.tool(
    'analyze_plugin_type',
    '根据用户的需求描述，分析并推荐最合适的金蝶Cosmic平台插件类型。支持10种编译型Java插件类型：表单(Form)、列表(List)、基础资料(BaseData)、工作流(Workflow)、报表(Report)、服务(Service)、操作(Operation)、校验(Validator)、转换(Convert)、定时任务(Schedule)。区别于KingScript脚本开发。',
    {
      requirement: z.string().describe('用户的插件需求描述，例如："我需要在保存单据时校验金额不能为负数"'),
    },
    async ({ requirement }) => {
      try {
        const results = pluginAnalyzer.analyze(requirement);
        const response = {
          recommendedType: results[0],
          alternatives: results.slice(1, 3),
          allTypes: pluginAnalyzer.getAllTypes(),
          note: '这是编译型Java插件分析结果，区别于KingScript脚本开发'
        };
        return { content: [{ type: 'text' as const, text: JSON.stringify(response, null, 2) }] };
      } catch (error: any) {
        return { content: [{ type: 'text' as const, text: JSON.stringify({ error: error.message }) }], isError: true };
      }
    }
  );

  // Tool 2: search_sdk_docs - 检索SDK文档
  server.tool(
    'search_sdk_docs',
    '检索金蝶Cosmic平台SDK文档。支持按类名、方法名、功能描述搜索，返回相关API信息。覆盖70+份SDK文档和2429个外部SDK类文档。可按插件类型过滤结果。',
    {
      query: z.string().describe('搜索关键词，可以是类名(如AbstractFormPlugin)、方法名(如beforeSave)或功能描述(如"保存校验")'),
      pluginType: z.string().optional().describe('按插件类型过滤，可选值: FormPlugin/ListPlugin/BaseDataPlugin/WorkflowPlugin/ReportPlugin/ServicePlugin/OperationPlugin/ValidatorPlugin/ConvertPlugin/SchedulePlugin'),
      maxResults: z.number().optional().describe('返回最大结果数，默认10'),
    },
    async ({ query, pluginType, maxResults }) => {
      try {
        const results = await docSearcher.search(query, pluginType, maxResults || 10);
        const stats = await docSearcher.getStats();

        const response = {
          results: results.map(r => ({
            className: r.doc.className,
            packageName: r.doc.packageName,
            description: r.doc.description.substring(0, 200),
            methods: r.doc.methods.slice(0, 5).map(m => ({
              name: m.name,
              returnType: m.returnType,
              params: m.parameters.map(p => `${p.type} ${p.name}`).join(', ')
            })),
            relevance: Math.round(r.score * 100) / 100,
            matchedTerms: r.matchedTerms,
            highlights: r.highlights
          })),
          totalIndexed: stats.totalDocs,
          query,
          pluginTypeFilter: pluginType || 'none'
        };
        return { content: [{ type: 'text' as const, text: JSON.stringify(response, null, 2) }] };
      } catch (error: any) {
        return { content: [{ type: 'text' as const, text: JSON.stringify({ error: error.message }) }], isError: true };
      }
    }
  );

  // Tool 3: generate_plugin_code - 生成插件代码
  server.tool(
    'generate_plugin_code',
    '根据插件类型和业务需求生成完整的编译型Java插件代码(.java文件)。生成的代码继承金蝶Cosmic平台对应的基类，包含正确的import、类结构和方法覆写。区别于KingScript脚本，生成的是标准Java编译型插件。',
    {
      pluginType: z.string().describe('插件类型: FormPlugin/ListPlugin/BaseDataPlugin/WorkflowPlugin/ReportPlugin/ServicePlugin/OperationPlugin/ValidatorPlugin/ConvertPlugin/SchedulePlugin'),
      className: z.string().describe('生成的Java类名，如 SalesOrderValidator'),
      packageName: z.string().describe('Java包名，如 com.kingdee.cosmic.plugin.sales'),
      description: z.string().describe('插件功能描述，如"销售订单提交时校验金额"'),
      requirements: z.array(z.string()).describe('具体功能需求列表，每项描述一个功能点'),
      sdkApis: z.array(z.string()).optional().describe('需要使用的SDK API完整类路径列表'),
    },
    async ({ pluginType, className, packageName, description, requirements, sdkApis }) => {
      try {
        const result = codeGenerator.generate({
          pluginType: pluginType as PluginType,
          className,
          packageName,
          description,
          requirements,
          sdkApis: sdkApis || []
        });

        const response = {
          success: result.success,
          filePath: result.filePath,
          className: result.className,
          packageName: result.packageName,
          imports: result.imports,
          code: result.code,
          warnings: result.warnings,
          nextStep: result.success
            ? '代码已生成，可使用 compile_and_verify 工具进行编译验证'
            : '代码生成失败，请检查参数'
        };
        return { content: [{ type: 'text' as const, text: JSON.stringify(response, null, 2) }] };
      } catch (error: any) {
        return { content: [{ type: 'text' as const, text: JSON.stringify({ error: error.message }) }], isError: true };
      }
    }
  );

  // Tool 4: compile_and_verify - 编译验证
  server.tool(
    'compile_and_verify',
    '编译指定的Java插件文件，验证代码正确性。自动加载D:\\库目录下的jar包作为classpath。返回编译结果，如有错误返回详细信息（行号、错误类型、建议修复方式）。',
    {
      filePath: z.string().describe('要编译的.java文件绝对路径'),
      classpath: z.string().optional().describe('额外的classpath路径，多个用分号;分隔'),
    },
    async ({ filePath, classpath }) => {
      try {
        const result = await compilerService.compile(filePath, classpath);

        const response = {
          success: result.success,
          filePath,
          outputPath: result.outputPath,
          errors: result.errors.map(e => ({
            line: e.line,
            column: e.column,
            message: e.message,
            errorType: e.errorType,
            suggestion: getSuggestionForError(e)
          })),
          errorCount: result.errors.length,
          nextStep: result.success
            ? '编译成功！插件代码可以正常使用。'
            : `存在 ${result.errors.length} 个编译错误，可使用 fix_compile_errors 工具自动修复`
        };
        return { content: [{ type: 'text' as const, text: JSON.stringify(response, null, 2) }] };
      } catch (error: any) {
        return { content: [{ type: 'text' as const, text: JSON.stringify({ error: error.message }) }], isError: true };
      }
    }
  );

  // Tool 5: fix_compile_errors - 修复编译错误
  server.tool(
    'fix_compile_errors',
    '根据编译错误信息自动修复Java插件代码。支持的修复类型：补全缺失的import语句、修正方法签名、类型转换修复、补全分号等语法问题。修复后可再次调用compile_and_verify验证。',
    {
      filePath: z.string().describe('需要修复的.java文件绝对路径'),
      errors: z.array(z.object({
        line: z.number().describe('错误所在行号'),
        message: z.string().describe('错误信息'),
        errorType: z.string().describe('错误类型: import/type/method/syntax/other'),
      })).describe('编译错误列表（来自compile_and_verify的输出）'),
    },
    async ({ filePath, errors }) => {
      try {
        const result = await compilerService.fixErrors(filePath, errors);

        const response = {
          success: result.success,
          filePath: result.filePath,
          fixesApplied: result.fixesApplied.map(f => ({
            line: f.line,
            description: f.description,
            before: f.originalCode.trim(),
            after: f.fixedCode.trim()
          })),
          fixCount: result.fixesApplied.length,
          remainingErrors: result.remainingErrors,
          remainingCount: result.remainingErrors.length,
          nextStep: result.success
            ? '所有错误已修复，建议再次调用 compile_and_verify 确认编译通过'
            : `还有 ${result.remainingErrors.length} 个错误无法自动修复，可能需要手动处理或检索SDK文档确认正确API`
        };
        return { content: [{ type: 'text' as const, text: JSON.stringify(response, null, 2) }] };
      } catch (error: any) {
        return { content: [{ type: 'text' as const, text: JSON.stringify({ error: error.message }) }], isError: true };
      }
    }
  );

  // ===================== MCP Resources =====================

  // Resource: plugin-types - 插件类型完整列表
  server.resource(
    'plugin-types',
    'cosmic://plugin-types',
    async (uri) => ({
      contents: [{
        uri: uri.href,
        mimeType: 'application/json',
        text: JSON.stringify({
          description: '金蝶Cosmic平台支持的10种编译型Java插件类型（区别于KingScript脚本）',
          types: PLUGIN_TYPE_REGISTRY.map(p => ({
            id: p.type,
            name: p.name,
            description: p.description,
            baseClass: p.baseClass,
            keywords: p.keywords.slice(0, 5)
          }))
        }, null, 2)
      }]
    })
  );

  // Resource: sdk-index - SDK文档索引统计
  server.resource(
    'sdk-index',
    'cosmic://sdk-index',
    async (uri) => {
      const stats = await docSearcher.getStats();
      return {
        contents: [{
          uri: uri.href,
          mimeType: 'application/json',
          text: JSON.stringify({
            description: '金蝶Cosmic SDK文档索引统计信息',
            stats,
            docPaths: {
              sdkDocs: DOCS_SDK_PATH,
              classDocs: DOCS_CLASSES_PATH
            },
            note: '文档支持 Markdown/HTML/JSON/纯文本 混合格式'
          }, null, 2)
        }]
      };
    }
  );

  return server;
}

/**
 * 为编译错误生成修复建议
 */
function getSuggestionForError(error: { errorType: string; message: string }): string {
  switch (error.errorType) {
    case 'import':
      return '尝试使用 fix_compile_errors 自动补全import，或使用 search_sdk_docs 搜索正确的类路径';
    case 'type':
      return '检查类型兼容性，可能需要类型转换或使用正确的泛型参数';
    case 'method':
      return '使用 search_sdk_docs 搜索正确的方法签名，确认参数类型和返回值';
    case 'syntax':
      return '检查语法错误，通常是缺少分号、括号不匹配等问题';
    default:
      return '请检查错误信息并参考SDK文档';
  }
}
