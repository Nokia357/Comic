import * as fs from 'fs';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import { CompileResult, CompileError } from '../types/plugin-types.js';

const execAsync = promisify(exec);

/**
 * 修复建议
 */
export interface FixSuggestion {
  line: number;
  originalCode: string;
  fixedCode: string;
  description: string;
}

/**
 * 修复结果
 */
export interface FixResult {
  success: boolean;
  filePath: string;
  fixesApplied: FixSuggestion[];
  remainingErrors: CompileError[];
  newCode: string;
}

/**
 * Java编译器服务
 * 负责编译.java文件、解析错误、自动修复
 */
export class CompilerService {
  private libDir: string;

  constructor(libDir: string = 'D:\\库') {
    this.libDir = libDir;
  }

  /**
   * 编译Java文件
   * @param filePath .java文件路径
   * @param classpath 额外classpath
   */
  async compile(filePath: string, classpath?: string): Promise<CompileResult> {
    if (!fs.existsSync(filePath)) {
      return {
        success: false,
        errors: [{ line: 0, column: 0, message: `文件不存在: ${filePath}`, errorType: 'other' }]
      };
    }

    // 构建classpath
    const cpParts: string[] = [];
    if (classpath) cpParts.push(classpath);

    // 添加D:\库 下的所有jar包
    const jarFiles = this.findJarFiles(this.libDir);
    if (jarFiles.length > 0) {
      cpParts.push(...jarFiles);
    }

    const cpStr = cpParts.length > 0 ? `-cp "${cpParts.join(';')}"` : '';
    const outputDir = path.join(path.dirname(filePath), 'classes');

    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const command = `javac -encoding UTF-8 ${cpStr} -d "${outputDir}" "${filePath}" 2>&1`;

    try {
      const { stdout, stderr } = await execAsync(command, { timeout: 30000 });
      const output = stdout + stderr;

      if (!output.trim()) {
        return { success: true, errors: [], outputPath: outputDir };
      }

      const errors = this.parseCompileErrors(output, filePath);
      return {
        success: errors.length === 0,
        errors,
        outputPath: errors.length === 0 ? outputDir : undefined
      };
    } catch (error: any) {
      const output = error.stdout || error.stderr || error.message || '';
      const errors = this.parseCompileErrors(output, filePath);

      if (errors.length === 0) {
        errors.push({
          line: 0,
          column: 0,
          message: `编译执行失败: ${output.substring(0, 500)}`,
          errorType: 'other'
        });
      }

      return { success: false, errors };
    }
  }

  /**
   * 解析javac编译错误输出
   */
  private parseCompileErrors(output: string, filePath: string): CompileError[] {
    const errors: CompileError[] = [];
    const lines = output.split('\n');
    const fileName = path.basename(filePath);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      // 匹配错误格式: filename.java:line: error: message
      const errorMatch = line.match(/\.java:(\d+):\s*(?:error|错误):\s*(.+)/);
      if (errorMatch) {
        const lineNum = parseInt(errorMatch[1]);
        const message = errorMatch[2].trim();
        const errorType = this.classifyError(message);

        errors.push({ line: lineNum, column: 0, message, errorType });
      }

      // 匹配中文javac错误格式
      const cnErrorMatch = line.match(/\.java:(\d+):\s*(.+)/);
      if (!errorMatch && cnErrorMatch && (line.includes('错误') || line.includes('error'))) {
        const lineNum = parseInt(cnErrorMatch[1]);
        const message = cnErrorMatch[2].trim();
        const errorType = this.classifyError(message);

        errors.push({ line: lineNum, column: 0, message, errorType });
      }
    }

    return errors;
  }

  /**
   * 分类编译错误类型
   */
  private classifyError(message: string): 'import' | 'type' | 'method' | 'syntax' | 'other' {
    const lower = message.toLowerCase();

    if (lower.includes('cannot find symbol') || lower.includes('找不到符号')) {
      if (lower.includes('class') || lower.includes('package') || lower.includes('类')) {
        return 'import';
      }
      if (lower.includes('method') || lower.includes('方法')) {
        return 'method';
      }
      return 'type';
    }

    if (lower.includes('incompatible types') || lower.includes('不兼容的类型')) {
      return 'type';
    }

    if (lower.includes('cannot be applied') || lower.includes('无法应用')) {
      return 'method';
    }

    if (lower.includes(';') || lower.includes('expected') || lower.includes('非法') || lower.includes('illegal')) {
      return 'syntax';
    }

    return 'other';
  }

  /**
   * 自动修复编译错误
   * @param filePath Java文件路径
   * @param errors 编译错误列表
   */
  async fixErrors(filePath: string, errors: { line: number; message: string; errorType: string }[]): Promise<FixResult> {
    if (!fs.existsSync(filePath)) {
      return {
        success: false,
        filePath,
        fixesApplied: [],
        remainingErrors: errors.map(e => ({ ...e, column: 0, errorType: e.errorType as CompileError['errorType'] })),
        newCode: ''
      };
    }

    let code = fs.readFileSync(filePath, 'utf-8');
    const codeLines = code.split('\n');
    const fixesApplied: FixSuggestion[] = [];
    const fixedErrors = new Set<number>();

    for (let i = 0; i < errors.length; i++) {
      const error = errors[i];

      switch (error.errorType) {
        case 'import':
          const importFix = this.fixImportError(codeLines, error);
          if (importFix) {
            fixesApplied.push(importFix);
            fixedErrors.add(i);
          }
          break;

        case 'type':
          const typeFix = this.fixTypeError(codeLines, error);
          if (typeFix) {
            fixesApplied.push(typeFix);
            fixedErrors.add(i);
          }
          break;

        case 'method':
          const methodFix = this.fixMethodError(codeLines, error);
          if (methodFix) {
            fixesApplied.push(methodFix);
            fixedErrors.add(i);
          }
          break;

        case 'syntax':
          const syntaxFix = this.fixSyntaxError(codeLines, error);
          if (syntaxFix) {
            fixesApplied.push(syntaxFix);
            fixedErrors.add(i);
          }
          break;
      }
    }

    // 应用修复（import修复需要插入到文件头部）
    const importFixes = fixesApplied.filter(f => f.description.includes('import'));
    const otherFixes = fixesApplied.filter(f => !f.description.includes('import'));

    // 先应用行内修复
    for (const fix of otherFixes) {
      if (fix.line > 0 && fix.line <= codeLines.length) {
        codeLines[fix.line - 1] = fix.fixedCode;
      }
    }

    // 插入缺失的import语句
    if (importFixes.length > 0) {
      const lastImportIdx = codeLines.findIndex((line, idx) =>
        idx > 0 && !line.trim().startsWith('import') && codeLines[idx - 1].trim().startsWith('import')
      );
      const insertIdx = lastImportIdx > 0 ? lastImportIdx : 2; // package之后

      for (const fix of importFixes.reverse()) {
        codeLines.splice(insertIdx, 0, fix.fixedCode);
      }
    }

    const newCode = codeLines.join('\n');
    fs.writeFileSync(filePath, newCode, 'utf-8');

    // 计算未修复的错误
    const remainingErrors: CompileError[] = errors
      .filter((_, i) => !fixedErrors.has(i))
      .map(e => ({ line: e.line, column: 0, message: e.message, errorType: e.errorType as CompileError['errorType'] }));

    return {
      success: remainingErrors.length === 0,
      filePath,
      fixesApplied,
      remainingErrors,
      newCode
    };
  }

  /**
   * 修复import错误 - 尝试补全缺失的import
   */
  private fixImportError(codeLines: string[], error: { line: number; message: string }): FixSuggestion | null {
    // 从错误信息中提取缺失的类名
    const classMatch = error.message.match(/(?:class|symbol|符号)\s*[:：]?\s*(?:class\s+)?(\w+)/i);
    if (!classMatch) return null;

    const missingClass = classMatch[1];
    const importStatement = this.resolveImport(missingClass);

    if (importStatement) {
      return {
        line: 0, // import插入到头部
        originalCode: '',
        fixedCode: `import ${importStatement};`,
        description: `补全import: ${importStatement}`
      };
    }
    return null;
  }

  /**
   * 修复类型错误
   */
  private fixTypeError(codeLines: string[], error: { line: number; message: string }): FixSuggestion | null {
    if (error.line <= 0 || error.line > codeLines.length) return null;

    const line = codeLines[error.line - 1];

    // 常见类型转换修复
    if (error.message.includes('String') && error.message.includes('Object')) {
      const fixed = line.replace(/= (.+);/, '= String.valueOf($1);');
      if (fixed !== line) {
        return { line: error.line, originalCode: line, fixedCode: fixed, description: '添加类型转换 String.valueOf()' };
      }
    }

    if (error.message.includes('int') && error.message.includes('Integer')) {
      const fixed = line.replace(/\(int\)/, '').replace(/Integer\.valueOf\(([^)]+)\)/, '(int)$1');
      if (fixed !== line) {
        return { line: error.line, originalCode: line, fixedCode: fixed, description: '修复int/Integer类型转换' };
      }
    }

    return null;
  }

  /**
   * 修复方法调用错误
   */
  private fixMethodError(codeLines: string[], error: { line: number; message: string }): FixSuggestion | null {
    if (error.line <= 0 || error.line > codeLines.length) return null;

    const line = codeLines[error.line - 1];

    // 方法不存在时的常见修复
    if (error.message.includes('cannot find symbol') || error.message.includes('找不到符号')) {
      // 尝试注释掉问题行并添加TODO
      return {
        line: error.line,
        originalCode: line,
        fixedCode: `${line} // FIXME: ${error.message}`,
        description: `标记待修复: ${error.message}`
      };
    }

    return null;
  }

  /**
   * 修复语法错误
   */
  private fixSyntaxError(codeLines: string[], error: { line: number; message: string }): FixSuggestion | null {
    if (error.line <= 0 || error.line > codeLines.length) return null;

    const line = codeLines[error.line - 1];

    // 缺少分号
    if (error.message.includes("';'") || error.message.includes('需要\';\'')) {
      if (!line.trimEnd().endsWith(';') && !line.trimEnd().endsWith('{') && !line.trimEnd().endsWith('}')) {
        return {
          line: error.line,
          originalCode: line,
          fixedCode: line.trimEnd() + ';',
          description: '补全缺失的分号'
        };
      }
    }

    return null;
  }

  /**
   * 根据类名解析完整import路径
   * 基于金蝶Cosmic SDK常用类映射
   */
  private resolveImport(className: string): string | null {
    const commonImports: Record<string, string> = {
      // 核心类
      'DynamicObject': 'kd.bos.dataentity.entity.DynamicObject',
      'DynamicObjectCollection': 'kd.bos.dataentity.entity.DynamicObjectCollection',
      'DynamicObjectType': 'kd.bos.dataentity.metadata.dynamicobject.DynamicObjectType',

      // 表单相关
      'AbstractFormPlugin': 'kd.bos.form.plugin.AbstractFormPlugin',
      'AbstractListPlugin': 'kd.bos.list.plugin.AbstractListPlugin',
      'AbstractBillPlugIn': 'kd.bos.bill.AbstractBillPlugIn',
      'IFormView': 'kd.bos.form.IFormView',
      'IDataModel': 'kd.bos.entity.datamodel.IDataModel',

      // 事件类
      'EventObject': 'java.util.EventObject',
      'BeforeDoOperationEventArgs': 'kd.bos.form.events.BeforeDoOperationEventArgs',
      'AfterDoOperationEventArgs': 'kd.bos.form.events.AfterDoOperationEventArgs',
      'PropertyChangedArgs': 'kd.bos.entity.datamodel.events.PropertyChangedArgs',
      'ItemClickEvent': 'kd.bos.form.control.events.ItemClickEvent',
      'SetFilterEvent': 'kd.bos.list.events.SetFilterEvent',
      'BeginOperationTransactionArgs': 'kd.bos.entity.plugin.args.BeginOperationTransactionArgs',
      'EndOperationTransactionArgs': 'kd.bos.entity.plugin.args.EndOperationTransactionArgs',

      // 操作和校验
      'AbstractOperationServicePlugIn': 'kd.bos.entity.plugin.AbstractOperationServicePlugIn',
      'AbstractValidator': 'kd.bos.entity.validate.AbstractValidator',
      'ValidateResult': 'kd.bos.entity.validate.ValidateResult',

      // 服务
      'ServiceHelper': 'kd.bos.servicehelper.operation.ServiceHelper',
      'QueryServiceHelper': 'kd.bos.servicehelper.QueryServiceHelper',
      'BusinessDataServiceHelper': 'kd.bos.servicehelper.BusinessDataServiceHelper',

      // 工作流
      'AbstractWorkflowPlugin': 'kd.bos.workflow.plugin.AbstractWorkflowPlugin',
      'MessageInfo': 'kd.bos.workflow.engine.msg.info.MessageInfo',

      // 报表
      'AbstractReportFormPlugin': 'kd.bos.report.plugin.AbstractReportFormPlugin',
      'ReportQueryParam': 'kd.bos.report.ReportQueryParam',

      // 转换
      'AbstractConvertPlugIn': 'kd.bos.entity.botp.plugin.AbstractConvertPlugIn',
      'AfterConvertEventArgs': 'kd.bos.entity.botp.plugin.args.AfterConvertEventArgs',

      // 定时任务
      'AbstractSchedulePlugin': 'kd.bos.schedule.plugin.AbstractSchedulePlugin',
      'ScheduleArgs': 'kd.bos.schedule.api.ScheduleArgs',

      // 工具类
      'QFilter': 'kd.bos.orm.query.QFilter',
      'QCP': 'kd.bos.orm.query.QCP',
      'SerializationUtils': 'kd.bos.dataentity.serialization.SerializationUtils',
      'StringUtils': 'kd.bos.dataentity.utils.StringUtils',
      'OrmUtils': 'kd.bos.orm.OrmUtils',

      // Java标准库
      'List': 'java.util.List',
      'ArrayList': 'java.util.ArrayList',
      'Map': 'java.util.Map',
      'HashMap': 'java.util.HashMap',
      'Date': 'java.util.Date',
      'BigDecimal': 'java.math.BigDecimal',
      'Arrays': 'java.util.Arrays',
      'Collections': 'java.util.Collections',
      'Logger': 'java.util.logging.Logger',
    };

    return commonImports[className] || null;
  }

  /**
   * 查找目录下所有jar文件
   */
  private findJarFiles(dir: string): string[] {
    const jars: string[] = [];
    if (!fs.existsSync(dir)) return jars;

    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isFile() && entry.name.endsWith('.jar')) {
          jars.push(fullPath);
        } else if (entry.isDirectory()) {
          jars.push(...this.findJarFiles(fullPath));
        }
      }
    } catch {
      // 忽略权限错误
    }
    return jars;
  }
}
