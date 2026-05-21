# AbstractFormPlugin

## 包名
kd.bos.form.plugin.AbstractFormPlugin

## 描述
表单插件基类，所有表单类型（单据、基础资料等）的插件都需要继承此类。提供了表单生命周期各阶段的回调方法。

## 常用方法

### afterBindData(EventObject e)
- 返回类型: void
- 参数: EventObject e - 事件对象
- 说明: 表单数据绑定完成后触发，常用于初始化界面控件状态

### beforeSave(BeforeDoOperationEventArgs args)
- 返回类型: void
- 参数: BeforeDoOperationEventArgs args - 操作事件参数
- 说明: 保存操作执行前触发，可在此校验数据并阻止保存

### afterSave(AfterDoOperationEventArgs args)
- 返回类型: void
- 参数: AfterDoOperationEventArgs args - 操作事件参数
- 说明: 保存操作执行后触发，常用于后续业务处理

### propertyChanged(PropertyChangedArgs e)
- 返回类型: void
- 参数: PropertyChangedArgs e - 属性变更事件
- 说明: 字段值变更时触发，可获取变更前后的值

### beforeDoOperation(BeforeDoOperationEventArgs args)
- 返回类型: void
- 参数: BeforeDoOperationEventArgs args - 操作事件参数
- 说明: 任何操作执行前触发，可根据操作类型执行不同逻辑

### afterDoOperation(AfterDoOperationEventArgs args)
- 返回类型: void
- 参数: AfterDoOperationEventArgs args - 操作事件参数
- 说明: 任何操作执行后触发

### itemClick(ItemClickEvent evt)
- 返回类型: void
- 参数: ItemClickEvent evt - 按钮点击事件
- 说明: 工具栏按钮或菜单项点击时触发

### getModel()
- 返回类型: IDataModel
- 说明: 获取表单数据模型

### getView()
- 返回类型: IFormView
- 说明: 获取表单视图对象

## 使用示例

```java
public class MyFormPlugin extends AbstractFormPlugin {
    @Override
    public void afterBindData(EventObject e) {
        super.afterBindData(e);
        // 获取数据模型
        IDataModel model = this.getModel();
        // 获取字段值
        Object value = model.getValue("fieldKey");
    }
}
```
