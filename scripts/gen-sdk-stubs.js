const fs = require('fs');
const path = require('path');
const base = 'D:\\库\\sdk-stub\\src';

const files = {
  'kd/bos/servicehelper/operation/ServiceHelper.java': `package kd.bos.servicehelper.operation;
import kd.bos.dataentity.entity.DynamicObject;
public class ServiceHelper {
  public static Object save(String entityName, DynamicObject[] objs){return null;}
  public static Object submit(String entityName, Object[] pkIds){return null;}
  public static Object audit(String entityName, Object[] pkIds){return null;}
}`,
  'kd/bos/servicehelper/QueryServiceHelper.java': `package kd.bos.servicehelper;
import kd.bos.dataentity.entity.DynamicObject;
import kd.bos.dataentity.entity.DynamicObjectCollection;
public class QueryServiceHelper {
  public static DynamicObjectCollection query(String entityName, String selectFields, Object[] filters){return new DynamicObjectCollection();}
  public static DynamicObject queryOne(String entityName, String selectFields, Object[] filters){return null;}
  public static Object[] queryPrimaryKeys(String entityName, Object[] filters, String orderBy, int top){return new Object[0];}
  public static int queryCount(String entityName, Object[] filters){return 0;}
}`,
  'kd/bos/servicehelper/BusinessDataServiceHelper.java': `package kd.bos.servicehelper;
import kd.bos.dataentity.entity.DynamicObject;
public class BusinessDataServiceHelper {
  public static DynamicObject loadSingle(Object pkId, String entityName){return new DynamicObject();}
  public static DynamicObject[] load(String entityName, Object[] pkIds){return new DynamicObject[0];}
  public static DynamicObject newDynamicObject(String entityName){return new DynamicObject();}
}`,
  'kd/bos/orm/query/QFilter.java': `package kd.bos.orm.query;
public class QFilter {
  public QFilter(String fieldName, String operator, Object value){}
  public QFilter and(QFilter other){return this;}
  public QFilter or(QFilter other){return this;}
}`,
  'kd/bos/orm/query/QCP.java': `package kd.bos.orm.query;
public class QCP {
  public static final String equals = "=";
  public static final String not_equals = "!=";
  public static final String like = "like";
  public static final String large_than = ">";
  public static final String less_than = "<";
  public static final String in = "in";
}`,
  'kd/bos/schedule/plugin/AbstractSchedulePlugin.java': `package kd.bos.schedule.plugin;
public class AbstractSchedulePlugin {
  public void execute(Object args){}
}`,
  'kd/bos/schedule/api/ScheduleArgs.java': `package kd.bos.schedule.api;
public class ScheduleArgs {
  public String getTaskId(){return null;}
}`,
  'kd/bos/workflow/plugin/AbstractWorkflowPlugin.java': `package kd.bos.workflow.plugin;
public class AbstractWorkflowPlugin {
  public void beforeApprove(Object info){}
  public void afterApprove(Object info){}
  public void beforeReject(Object info){}
  public void afterReject(Object info){}
}`,
  'kd/bos/workflow/engine/msg/info/MessageInfo.java': `package kd.bos.workflow.engine.msg.info;
public class MessageInfo {
  public Object getBillId(){return null;}
  public String getEntityName(){return null;}
}`,
  'kd/bos/report/plugin/AbstractReportFormPlugin.java': `package kd.bos.report.plugin;
public class AbstractReportFormPlugin extends kd.bos.form.plugin.AbstractFormPlugin {
  public void initDefaultQueryParam(Object queryParam){}
  public void processRowData(String gridPK, Object dataObjects){}
}`,
  'kd/bos/report/ReportQueryParam.java': `package kd.bos.report;
public class ReportQueryParam {}`,
  'kd/bos/entity/botp/plugin/AbstractConvertPlugIn.java': `package kd.bos.entity.botp.plugin;
public class AbstractConvertPlugIn {
  public void beforeConvert(Object e){}
  public void afterConvert(Object e){}
}`,
  'kd/bos/entity/botp/plugin/args/AfterConvertEventArgs.java': `package kd.bos.entity.botp.plugin.args;
public class AfterConvertEventArgs {}`,
  'kd/bos/form/IFormView.java': `package kd.bos.form;
public interface IFormView {
  void updateView();
  void showMessage(String msg);
  void setVisible(boolean visible, String... keys);
  void setEnable(boolean enable, String... keys);
}`,
  'kd/bos/entity/datamodel/IDataModel.java': `package kd.bos.entity.datamodel;
public interface IDataModel {
  Object getValue(String key);
  Object getValue(String key, int rowIndex);
  void setValue(String key, Object value);
  void setValue(String key, Object value, int rowIndex);
  int getEntryRowCount(String entryKey);
}`,
};

for (const [fp, content] of Object.entries(files)) {
  const full = path.join(base, fp);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
  console.log('Created: ' + fp);
}
console.log('\nAll SDK stub source files created!');
