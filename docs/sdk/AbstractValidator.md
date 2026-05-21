# AbstractValidator

## 包名
kd.bos.entity.validate.AbstractValidator

## 描述
数据校验插件基类，用于在操作执行前对数据进行合法性校验。可以校验必填、范围、业务规则等。

## 常用方法

### validate()
- 返回类型: void
- 说明: 校验主方法，在此实现所有校验逻辑

### getDataEntities()
- 返回类型: DynamicObject[]
- 说明: 获取需要校验的数据对象数组

### addValidateResult(ValidateResult result)
- 返回类型: void
- 参数: ValidateResult result - 校验结果
- 说明: 添加一条校验错误信息

### addFatalErrorMessage(DynamicObject dataEntity, String message)
- 返回类型: void
- 说明: 添加致命错误，会阻止操作执行

### addWarningMessage(DynamicObject dataEntity, String message)
- 返回类型: void
- 说明: 添加警告信息，不阻止操作

## 使用示例

```java
public class AmountValidator extends AbstractValidator {
    @Override
    public void validate() {
        DynamicObject[] entities = this.getDataEntities();
        for (DynamicObject obj : entities) {
            BigDecimal amount = obj.getBigDecimal("amount");
            if (amount != null && amount.compareTo(BigDecimal.ZERO) < 0) {
                this.addFatalErrorMessage(obj, "金额不能为负数！");
            }
        }
    }
}
```
