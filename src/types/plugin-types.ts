export enum PluginType {
  Form = 'FormPlugin',
  List = 'ListPlugin',
  BaseData = 'BaseDataPlugin',
  Workflow = 'WorkflowPlugin',
  Report = 'ReportPlugin',
  Service = 'ServicePlugin',
  Operation = 'OperationPlugin',
  Validator = 'ValidatorPlugin',
  Convert = 'ConvertPlugin',
  Schedule = 'SchedulePlugin'
}

export interface PluginTypeInfo {
  type: PluginType;
  name: string;
  description: string;
  keywords: string[];
  baseClass: string;
  templatePath: string;
}

export interface PluginAnalysisResult {
  type: PluginType;
  confidence: number;
  reasoning: string;
  suggestedApis: string[];
}

export interface SdkDocEntry {
  id: string;
  className: string;
  packageName: string;
  methods: MethodInfo[];
  description: string;
  relatedPluginTypes: PluginType[];
  source: string;
}

export interface MethodInfo {
  name: string;
  returnType: string;
  parameters: ParameterInfo[];
  description: string;
}

export interface ParameterInfo {
  name: string;
  type: string;
  description: string;
}

export interface GenerateCodeRequest {
  pluginType: PluginType;
  className: string;
  packageName: string;
  description: string;
  requirements: string[];
  sdkApis: string[];
}

export interface CompileResult {
  success: boolean;
  errors: CompileError[];
  outputPath?: string;
}

export interface CompileError {
  line: number;
  column: number;
  message: string;
  errorType: 'import' | 'type' | 'method' | 'syntax' | 'other';
}
