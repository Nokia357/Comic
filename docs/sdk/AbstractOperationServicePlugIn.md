# AbstractOperationServicePlugIn

## 包名
kd.bos.entity.plugin.AbstractOperationServicePlugIn

## 描述
操作服务插件基类，用于在标准操作（保存、提交、审核、反审核、删除等）执行前后添加自定义业务逻辑。

## 常用方法

### onPreparePropertys(PreparePropertysEventArgs e)
- 返回类型: void
- 参数: PreparePropertysEventArgs e
- 说明: 操作准备阶段，指定需要加载的字段

### onAddValidators(AddValidatorsEventArgs e)
- 返回类型: void
- 参数: AddValidatorsEventArgs e
- 说明: 添加自定义校验器

### beforeExecuteOperationTransaction(BeginOperationTransactionArgs e)
- 返回类型: void
- 参数: BeginOperationTransactionArgs e
- 说明: 操作事务执行前，可在此添加前置逻辑

### afterExecuteOperationTransaction(EndOperationTransactionArgs e)
- 返回类型: void
- 参数: EndOperationTransactionArgs e
- 说明: 操作事务执行后，常用于后续处理如推送消息

### getDataEntities()
- 返回类型: DynamicObject[]
- 说明: 获取当前操作涉及的所有数据对象

## 使用示例

```java
public class MyOperationPlugin extends AbstractOperationServicePlugIn {
    @Override
    public void beforeExecuteOperationTransaction(BeginOperationTransactionArgs e) {
        super.beforeExecuteOperationTransaction(e);
        DynamicObject[] entities = e.getDataEntities();
        for (DynamicObject obj : entities) {
            // 操作前逻辑
        }
    }
}
```
