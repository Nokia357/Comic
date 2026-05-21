import { PluginType, PluginTypeInfo, PluginAnalysisResult } from '../types/plugin-types.js';

/**
 * 金蝶Cosmic平台 10种插件类型定义
 * 每种类型包含：关键词、描述、基类、适用场景
 */
export const PLUGIN_TYPE_REGISTRY: PluginTypeInfo[] = [
  {
    type: PluginType.Form,
    name: '表单插件',
    description: '单据表单操作插件，用于在表单界面的各个生命周期事件中执行业务逻辑，如加载、保存、提交、审核等操作时触发的自定义处理',
    keywords: ['表单', '单据', '保存', '加载', '界面', '字段变更', '按钮点击', '表单打开', '关闭', '初始化', 'afterBindData', 'beforeSave', 'afterSave', 'bill', 'form'],
    baseClass: 'AbstractFormPlugin',
    templatePath: 'templates/FormPlugin.java.tpl'
  },
  {
    type: PluginType.List,
    name: '列表插件',
    description: '列表界面插件，用于自定义列表展示、查询过滤、批量操作、列表按钮事件等',
    keywords: ['列表', '查询', '过滤', '批量', '列表界面', '序时簿', '分页', '排序', 'list', 'query', 'filter', 'setFilter'],
    baseClass: 'AbstractListPlugin',
    templatePath: 'templates/ListPlugin.java.tpl'
  },
  {
    type: PluginType.BaseData,
    name: '基础资料插件',
    description: '基础资料维护插件，用于扩展物料、客户、供应商等基础资料的维护逻辑',
    keywords: ['基础资料', '物料', '客户', '供应商', '编码规则', '基础数据', 'basedata', '资料维护', '主数据'],
    baseClass: 'AbstractBaseDataPlugin',
    templatePath: 'templates/BaseDataPlugin.java.tpl'
  },
  {
    type: PluginType.Workflow,
    name: '工作流插件',
    description: '工作流审批插件，用于在审批流程的各个节点执行自定义逻辑，如审批前校验、审批后通知推送等',
    keywords: ['工作流', '审批', '流程', '驳回', '转交', '加签', 'workflow', 'approve', '审批前', '审批后', '提交审批'],
    baseClass: 'AbstractWorkflowPlugin',
    templatePath: 'templates/WorkflowPlugin.java.tpl'
  },
  {
    type: PluginType.Report,
    name: '报表插件',
    description: '报表开发插件，用于自定义报表数据源、报表格式化、报表过滤条件等',
    keywords: ['报表', '数据源', '统计', '汇总', '报表格式', 'report', '分析', '图表', '导出'],
    baseClass: 'AbstractReportPlugin',
    templatePath: 'templates/ReportPlugin.java.tpl'
  },
  {
    type: PluginType.Service,
    name: '服务插件',
    description: '后台服务插件，用于实现后台业务服务，如数据同步、外部接口对接、消息处理等',
    keywords: ['服务', '后台', '接口', '同步', 'API', 'service', '服务端', '微服务', '调用', 'WebAPI'],
    baseClass: 'AbstractServicePlugin',
    templatePath: 'templates/ServicePlugin.java.tpl'
  },
  {
    type: PluginType.Operation,
    name: '操作插件',
    description: '操作扩展插件，用于在标准操作（如保存、提交、审核、反审核）执行前后添加自定义逻辑',
    keywords: ['操作', '按钮', '执行', '操作前', '操作后', 'operation', '自定义操作', '扩展操作', 'beforeExecute', 'afterExecute'],
    baseClass: 'AbstractOperationPlugin',
    templatePath: 'templates/OperationPlugin.java.tpl'
  },
  {
    type: PluginType.Validator,
    name: '校验插件',
    description: '数据校验插件，用于在操作执行前对数据进行合法性校验，如必填校验、范围校验、业务规则校验',
    keywords: ['校验', '验证', '检查', '必填', '规则', 'validate', 'validator', '合法性', '数据校验', '提交校验'],
    baseClass: 'AbstractValidator',
    templatePath: 'templates/ValidatorPlugin.java.tpl'
  },
  {
    type: PluginType.Convert,
    name: '转换插件',
    description: '单据转换插件，用于实现单据之间的转换逻辑，如销售订单转采购订单、采购订单转入库单等',
    keywords: ['转换', '下推', '上查', '单据转换', 'convert', '关联', '生成', '源单', '目标单'],
    baseClass: 'AbstractConvertPlugin',
    templatePath: 'templates/ConvertPlugin.java.tpl'
  },
  {
    type: PluginType.Schedule,
    name: '定时任务插件',
    description: '定时调度插件，用于实现定时执行的后台任务，如每日数据同步、定期报表生成、过期数据清理等',
    keywords: ['定时', '调度', '计划', '周期', '定时任务', 'schedule', 'cron', '定期执行', '自动执行'],
    baseClass: 'AbstractSchedulePlugin',
    templatePath: 'templates/SchedulePlugin.java.tpl'
  }
];

/**
 * 插件类型分析器
 * 根据用户自然语言描述匹配最合适的插件类型
 */
export class PluginAnalyzer {

  /**
   * 分析用户需求，返回匹配的插件类型（按置信度排序）
   */
  analyze(requirement: string): PluginAnalysisResult[] {
    const results: PluginAnalysisResult[] = [];
    const normalizedReq = requirement.toLowerCase();

    for (const pluginInfo of PLUGIN_TYPE_REGISTRY) {
      const score = this.calculateScore(normalizedReq, pluginInfo);
      if (score > 0) {
        results.push({
          type: pluginInfo.type,
          confidence: Math.min(score / 10, 1), // 归一化到 0-1
          reasoning: this.generateReasoning(normalizedReq, pluginInfo, score),
          suggestedApis: this.suggestApis(pluginInfo)
        });
      }
    }

    // 按置信度降序排列
    results.sort((a, b) => b.confidence - a.confidence);

    // 如果没有匹配，返回默认推荐
    if (results.length === 0) {
      results.push({
        type: PluginType.Form,
        confidence: 0.1,
        reasoning: '未找到明确匹配的插件类型，默认推荐表单插件（最常用类型）',
        suggestedApis: this.suggestApis(PLUGIN_TYPE_REGISTRY[0])
      });
    }

    return results;
  }

  /**
   * 计算需求与插件类型的匹配分数
   */
  private calculateScore(requirement: string, pluginInfo: PluginTypeInfo): number {
    let score = 0;

    // 关键词匹配（主要得分来源）
    for (const keyword of pluginInfo.keywords) {
      if (requirement.includes(keyword.toLowerCase())) {
        // 中文关键词权重更高
        score += keyword.length > 2 ? 3 : 2;
      }
    }

    // 描述语义匹配（辅助）
    const descWords = pluginInfo.description.split(/[，,。、\s]+/);
    for (const word of descWords) {
      if (word.length >= 2 && requirement.includes(word.toLowerCase())) {
        score += 1;
      }
    }

    return score;
  }

  /**
   * 生成分析推理说明
   */
  private generateReasoning(requirement: string, pluginInfo: PluginTypeInfo, score: number): string {
    const matchedKeywords = pluginInfo.keywords.filter(kw =>
      requirement.includes(kw.toLowerCase())
    );

    if (matchedKeywords.length > 0) {
      return `需求中包含关键词 [${matchedKeywords.join(', ')}]，匹配 ${pluginInfo.name}（${pluginInfo.description}）`;
    }
    return `基于语义分析，需求可能属于 ${pluginInfo.name} 类型`;
  }

  /**
   * 根据插件类型推荐常用API
   */
  private suggestApis(pluginInfo: PluginTypeInfo): string[] {
    const apiMap: Record<string, string[]> = {
      [PluginType.Form]: ['afterBindData', 'beforeSave', 'afterSave', 'beforeDoOperation', 'afterDoOperation', 'propertyChanged'],
      [PluginType.List]: ['setFilter', 'afterBindData', 'itemClick', 'beforeDoOperation', 'getOrderBy'],
      [PluginType.BaseData]: ['afterBindData', 'beforeSave', 'afterSave', 'beforeDeleteEntry'],
      [PluginType.Workflow]: ['beforeApprove', 'afterApprove', 'beforeReject', 'afterReject'],
      [PluginType.Report]: ['getReportData', 'getSchemaInfo', 'getFilterInfo', 'formatData'],
      [PluginType.Service]: ['onInvoke', 'doService', 'getServiceResult'],
      [PluginType.Operation]: ['beforeExecuteOperationTransaction', 'afterExecuteOperationTransaction', 'onPreparePropertys'],
      [PluginType.Validator]: ['validate', 'onAddValidators', 'checkData'],
      [PluginType.Convert]: ['afterConvert', 'beforeConvert', 'onGetSourceData', 'onFieldMapping'],
      [PluginType.Schedule]: ['execute', 'onSchedule', 'getScheduleConfig']
    };
    return apiMap[pluginInfo.type] || [];
  }

  /**
   * 获取插件类型详细信息
   */
  getPluginTypeInfo(type: PluginType): PluginTypeInfo | undefined {
    return PLUGIN_TYPE_REGISTRY.find(p => p.type === type);
  }

  /**
   * 获取所有插件类型概览
   */
  getAllTypes(): { type: string; name: string; description: string }[] {
    return PLUGIN_TYPE_REGISTRY.map(p => ({
      type: p.type,
      name: p.name,
      description: p.description
    }));
  }
}
