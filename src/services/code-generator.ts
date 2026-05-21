import * as fs from 'fs';
import * as path from 'path';
import { PluginType, GenerateCodeRequest } from '../types/plugin-types.js';
import { PLUGIN_TYPE_REGISTRY } from './plugin-analyzer.js';

/**
 * 代码生成结果
 */
export interface CodeGenerateResult {
  success: boolean;
  filePath: string;
  code: string;
  className: string;
  packageName: string;
  imports: string[];
  warnings: string[];
}

/**
 * Java插件代码生成器
 * 根据插件类型和业务需求生成完整的编译型Java插件代码
 */
export class CodeGenerator {
  private outputDir: string;
  private templateDir: string;

  constructor(outputDir: string, templateDir: string) {
    this.outputDir = outputDir;
    this.templateDir = templateDir;
    this.ensureDirs();
  }

  private ensureDirs(): void {
    if (!fs.existsSync(this.outputDir)) {
      fs.mkdirSync(this.outputDir, { recursive: true });
    }
  }

  /**
   * 生成插件代码
   */
  generate(request: GenerateCodeRequest): CodeGenerateResult {
    const pluginInfo = PLUGIN_TYPE_REGISTRY.find(p => p.type === request.pluginType);
    if (!pluginInfo) {
      return {
        success: false,
        filePath: '',
        code: '',
        className: request.className,
        packageName: request.packageName,
        imports: [],
        warnings: [`未知的插件类型: ${request.pluginType}`]
      };
    }

    // 构建代码
    const imports = this.buildImports(request.pluginType, request.sdkApis);
    const classBody = this.buildClassBody(request, pluginInfo.baseClass);
    const code = this.assembleCode(request.packageName, imports, request.className, pluginInfo.baseClass, classBody, request.description);

    // 写入文件
    const packagePath = request.packageName.replace(/\./g, path.sep);
    const outputSubDir = path.join(this.outputDir, packagePath);
    if (!fs.existsSync(outputSubDir)) {
      fs.mkdirSync(outputSubDir, { recursive: true });
    }
    const filePath = path.join(outputSubDir, `${request.className}.java`);
    fs.writeFileSync(filePath, code, 'utf-8');

    return {
      success: true,
      filePath,
      code,
      className: request.className,
      packageName: request.packageName,
      imports,
      warnings: []
    };
  }

  /**
   * 构建import语句列表
   */
  private buildImports(pluginType: PluginType, sdkApis: string[]): string[] {
    const baseImports: Record<string, string[]> = {
      [PluginType.Form]: [
        'kd.bos.form.plugin.AbstractFormPlugin',
        'kd.bos.dataentity.entity.DynamicObject',
        'kd.bos.form.events.BeforeDoOperationEventArgs',
        'kd.bos.form.events.AfterDoOperationEventArgs',
        'kd.bos.entity.datamodel.events.PropertyChangedArgs',
        'kd.bos.form.control.events.ItemClickEvent'
      ],
      [PluginType.List]: [
        'kd.bos.list.plugin.AbstractListPlugin',
        'kd.bos.dataentity.entity.DynamicObject',
        'kd.bos.entity.datamodel.events.PropertyChangedArgs',
        'kd.bos.list.events.SetFilterEvent'
      ],
      [PluginType.BaseData]: [
        'kd.bos.form.plugin.AbstractFormPlugin',
        'kd.bos.dataentity.entity.DynamicObject',
        'kd.bos.form.events.BeforeDoOperationEventArgs'
      ],
      [PluginType.Workflow]: [
        'kd.bos.workflow.plugin.AbstractWorkflowPlugin',
        'kd.bos.workflow.engine.msg.info.MessageInfo',
        'kd.bos.dataentity.entity.DynamicObject'
      ],
      [PluginType.Report]: [
        'kd.bos.report.plugin.AbstractReportFormPlugin',
        'kd.bos.report.ReportQueryParam',
        'kd.bos.dataentity.entity.DynamicObjectCollection'
      ],
      [PluginType.Service]: [
        'kd.bos.servicehelper.operation.ServiceHelper',
        'kd.bos.dataentity.entity.DynamicObject',
        'kd.bos.servicehelper.QueryServiceHelper'
      ],
      [PluginType.Operation]: [
        'kd.bos.entity.plugin.AbstractOperationServicePlugIn',
        'kd.bos.entity.plugin.args.BeginOperationTransactionArgs',
        'kd.bos.entity.plugin.args.EndOperationTransactionArgs',
        'kd.bos.dataentity.entity.DynamicObject'
      ],
      [PluginType.Validator]: [
        'kd.bos.entity.validate.AbstractValidator',
        'kd.bos.dataentity.entity.DynamicObject',
        'kd.bos.entity.validate.ValidateResult'
      ],
      [PluginType.Convert]: [
        'kd.bos.entity.botp.plugin.AbstractConvertPlugIn',
        'kd.bos.entity.botp.plugin.args.AfterConvertEventArgs',
        'kd.bos.dataentity.entity.DynamicObject'
      ],
      [PluginType.Schedule]: [
        'kd.bos.schedule.plugin.AbstractSchedulePlugin',
        'kd.bos.schedule.api.ScheduleArgs',
        'kd.bos.dataentity.entity.DynamicObject'
      ]
    };

    const imports = [...(baseImports[pluginType] || [])];

    // 添加SDK API相关的import
    for (const api of sdkApis) {
      if (api.includes('.') && !imports.includes(api)) {
        imports.push(api);
      }
    }

    return imports;
  }

  /**
   * 构建类体方法代码
   */
  private buildClassBody(request: GenerateCodeRequest, baseClass: string): string {
    const methods: string[] = [];

    switch (request.pluginType) {
      case PluginType.Form:
        methods.push(this.genFormMethods(request.requirements));
        break;
      case PluginType.List:
        methods.push(this.genListMethods(request.requirements));
        break;
      case PluginType.BaseData:
        methods.push(this.genBaseDataMethods(request.requirements));
        break;
      case PluginType.Workflow:
        methods.push(this.genWorkflowMethods(request.requirements));
        break;
      case PluginType.Report:
        methods.push(this.genReportMethods(request.requirements));
        break;
      case PluginType.Service:
        methods.push(this.genServiceMethods(request.requirements));
        break;
      case PluginType.Operation:
        methods.push(this.genOperationMethods(request.requirements));
        break;
      case PluginType.Validator:
        methods.push(this.genValidatorMethods(request.requirements));
        break;
      case PluginType.Convert:
        methods.push(this.genConvertMethods(request.requirements));
        break;
      case PluginType.Schedule:
        methods.push(this.genScheduleMethods(request.requirements));
        break;
    }

    return methods.join('\n\n');
  }

  /**
   * 组装完整Java源代码
   */
  private assembleCode(
    packageName: string,
    imports: string[],
    className: string,
    baseClass: string,
    classBody: string,
    description: string
  ): string {
    const importStatements = imports.map(i => `import ${i};`).join('\n');
    const now = new Date().toISOString().split('T')[0];

    return `package ${packageName};

${importStatements}

/**
 * ${description}
 * 
 * 插件类型: ${baseClass}
 * 生成时间: ${now}
 * 平台: 金蝶Cosmic
 * 注意: 这是编译型Java插件，区别于KingScript脚本
 */
public class ${className} extends ${baseClass} {

${classBody}
}
`;
  }

  // =================== 各类型方法生成 ===================

  private genFormMethods(requirements: string[]): string {
    let code = '';

    code += `    @Override
    public void afterBindData(EventObject e) {
        super.afterBindData(e);
        // 表单数据绑定后的初始化逻辑
${requirements.map(r => `        // TODO: ${r}`).join('\n')}
    }`;

    if (requirements.some(r => r.includes('保存') || r.includes('save'))) {
      code += `\n\n    @Override
    public void beforeSave(BeforeDoOperationEventArgs args) {
        super.beforeSave(args);
        // 保存前的业务逻辑校验
${requirements.filter(r => r.includes('保存') || r.includes('save')).map(r => `        // TODO: ${r}`).join('\n')}
    }`;
    }

    if (requirements.some(r => r.includes('字段') || r.includes('变更') || r.includes('changed'))) {
      code += `\n\n    @Override
    public void propertyChanged(PropertyChangedArgs e) {
        super.propertyChanged(e);
        String fieldKey = e.getProperty().getName();
        // 字段值变更事件处理
${requirements.filter(r => r.includes('字段') || r.includes('变更')).map(r => `        // TODO: ${r}`).join('\n')}
    }`;
    }

    if (requirements.some(r => r.includes('按钮') || r.includes('点击'))) {
      code += `\n\n    @Override
    public void itemClick(ItemClickEvent evt) {
        super.itemClick(evt);
        String itemKey = evt.getItemKey();
        // 按钮点击事件处理
${requirements.filter(r => r.includes('按钮') || r.includes('点击')).map(r => `        // TODO: ${r}`).join('\n')}
    }`;
    }

    return code;
  }

  private genListMethods(requirements: string[]): string {
    let code = `    @Override
    public void afterBindData(EventObject e) {
        super.afterBindData(e);
        // 列表数据绑定后逻辑
${requirements.map(r => `        // TODO: ${r}`).join('\n')}
    }`;

    if (requirements.some(r => r.includes('过滤') || r.includes('查询') || r.includes('filter'))) {
      code += `\n\n    @Override
    public void setFilter(SetFilterEvent e) {
        super.setFilter(e);
        // 自定义列表过滤条件
${requirements.filter(r => r.includes('过滤') || r.includes('查询')).map(r => `        // TODO: ${r}`).join('\n')}
    }`;
    }

    return code;
  }

  private genBaseDataMethods(requirements: string[]): string {
    return `    @Override
    public void afterBindData(EventObject e) {
        super.afterBindData(e);
        // 基础资料表单初始化
${requirements.map(r => `        // TODO: ${r}`).join('\n')}
    }

    @Override
    public void beforeSave(BeforeDoOperationEventArgs args) {
        super.beforeSave(args);
        // 基础资料保存前校验
    }`;
  }

  private genWorkflowMethods(requirements: string[]): string {
    return `    @Override
    public void beforeApprove(MessageInfo messageInfo) {
        // 审批前校验逻辑
${requirements.map(r => `        // TODO: ${r}`).join('\n')}
    }

    @Override
    public void afterApprove(MessageInfo messageInfo) {
        // 审批后处理逻辑（如推送通知）
    }`;
  }

  private genReportMethods(requirements: string[]): string {
    return `    @Override
    public void initDefaultQueryParam(ReportQueryParam queryParam) {
        super.initDefaultQueryParam(queryParam);
        // 初始化报表默认查询参数
${requirements.map(r => `        // TODO: ${r}`).join('\n')}
    }

    @Override
    public void processRowData(String gridPK, DynamicObjectCollection dataObjects) {
        super.processRowData(gridPK, dataObjects);
        // 处理报表行数据
    }`;
  }

  private genServiceMethods(requirements: string[]): string {
    return `    /**
     * 服务执行入口
     */
    public Object doService(DynamicObject config) {
        // 后台服务执行逻辑
${requirements.map(r => `        // TODO: ${r}`).join('\n')}
        return null;
    }`;
  }

  private genOperationMethods(requirements: string[]): string {
    return `    @Override
    public void beforeExecuteOperationTransaction(BeginOperationTransactionArgs e) {
        super.beforeExecuteOperationTransaction(e);
        // 操作执行前逻辑
${requirements.map(r => `        // TODO: ${r}`).join('\n')}
    }

    @Override
    public void afterExecuteOperationTransaction(EndOperationTransactionArgs e) {
        super.afterExecuteOperationTransaction(e);
        // 操作执行后逻辑
    }`;
  }

  private genValidatorMethods(requirements: string[]): string {
    return `    @Override
    public void validate() {
        // 数据校验逻辑
        DynamicObject[] dataObjects = this.getDataEntities();
        for (DynamicObject obj : dataObjects) {
${requirements.map(r => `            // TODO: ${r}`).join('\n')}
        }
    }

    /**
     * 添加校验错误信息
     */
    private void addErrorMessage(DynamicObject obj, String message) {
        this.addValidateResult(new ValidateResult(obj, message));
    }`;
  }

  private genConvertMethods(requirements: string[]): string {
    return `    @Override
    public void afterConvert(AfterConvertEventArgs e) {
        super.afterConvert(e);
        // 单据转换后的数据处理
${requirements.map(r => `        // TODO: ${r}`).join('\n')}
    }

    @Override
    public void beforeConvert(Object e) {
        // 单据转换前的校验
    }`;
  }

  private genScheduleMethods(requirements: string[]): string {
    return `    @Override
    public void execute(ScheduleArgs args) {
        // 定时任务执行逻辑
${requirements.map(r => `        // TODO: ${r}`).join('\n')}
    }

    /**
     * 获取调度配置
     */
    public String getScheduleConfig() {
        return "0 0 2 * * ?"; // 默认每天凌晨2点执行
    }`;
  }
}
