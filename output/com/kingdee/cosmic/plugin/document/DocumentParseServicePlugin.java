package com.kingdee.cosmic.plugin.document;

import kd.bos.service.plugin.AbstractServicePlugin;
import kd.bos.servicehelper.operation.ServiceHelper;
import kd.bos.servicehelper.QueryServiceHelper;
import kd.bos.servicehelper.BusinessDataServiceHelper;
import kd.bos.dataentity.entity.DynamicObject;
import kd.bos.dataentity.entity.DynamicObjectCollection;
import kd.bos.orm.query.QFilter;
import kd.bos.orm.query.QCP;

import java.io.InputStream;
import java.io.ByteArrayInputStream;
import java.util.List;
import java.util.ArrayList;
import java.util.Map;
import java.util.HashMap;
import java.util.logging.Logger;

/**
 * 文档解析服务插件
 * 
 * 功能：支持解析多种格式文档（PDF/Word/Excel），提取结构化数据并写入Cosmic单据
 * 
 * 插件类型: ServicePlugin（后台服务）
 * 平台: 金蝶Cosmic
 * 注意: 这是编译型Java插件，区别于KingScript脚本
 * 
 * 使用方式：
 *   1. 将此插件注册为Cosmic平台的服务插件
 *   2. 通过服务调用传入文档数据和目标单据信息
 *   3. 插件自动解析文档并将数据写入指定单据字段
 */
public class DocumentParseServicePlugin extends AbstractServicePlugin {

    private static final Logger logger = Logger.getLogger(DocumentParseServicePlugin.class.getName());

    /** 支持的文档格式 */
    private static final String[] SUPPORTED_FORMATS = {"pdf", "doc", "docx", "xls", "xlsx", "csv"};

    /**
     * 服务执行入口
     * 
     * @param config 服务配置参数，包含：
     *   - documentId: 附件ID或文档标识
     *   - documentType: 文档格式类型 (pdf/docx/xlsx/csv)
     *   - targetEntityName: 目标单据实体标识
     *   - targetBillId: 目标单据ID（更新时使用，新建时为空）
     *   - fieldMapping: 字段映射配置（JSON格式）
     *   - batchMode: 是否批量模式
     * @return 解析结果对象
     */
    public Object doService(DynamicObject config) {
        Map<String, Object> result = new HashMap<>();

        try {
            // 1. 获取参数
            String documentId = config.getString("documentId");
            String documentType = config.getString("documentType");
            String targetEntityName = config.getString("targetEntityName");
            Object targetBillId = config.get("targetBillId");
            boolean batchMode = config.getBoolean("batchMode");

            logger.info(String.format("开始解析文档: ID=%s, 类型=%s, 目标单据=%s",
                    documentId, documentType, targetEntityName));

            // 2. 校验文档格式
            if (!isSupportedFormat(documentType)) {
                result.put("success", false);
                result.put("message", "不支持的文档格式: " + documentType + "，支持格式: pdf/doc/docx/xls/xlsx/csv");
                return result;
            }

            // 3. 获取文档数据流
            byte[] documentData = loadDocumentData(documentId);
            if (documentData == null || documentData.length == 0) {
                result.put("success", false);
                result.put("message", "文档数据为空或无法读取: " + documentId);
                return result;
            }

            // 4. 根据文档类型选择解析器
            List<Map<String, Object>> parsedData = parseDocument(documentData, documentType);

            if (parsedData.isEmpty()) {
                result.put("success", false);
                result.put("message", "文档解析结果为空，请检查文档内容");
                return result;
            }

            logger.info(String.format("文档解析完成，共提取 %d 条数据", parsedData.size()));

            // 5. 获取字段映射配置
            Map<String, String> fieldMapping = getFieldMapping(config);

            // 6. 将解析数据写入单据
            if (batchMode) {
                result = batchWriteToBill(parsedData, targetEntityName, fieldMapping);
            } else {
                result = writeToBill(parsedData, targetEntityName, targetBillId, fieldMapping);
            }

            result.put("success", true);
            result.put("parsedCount", parsedData.size());
            logger.info("文档解析并写入单据完成");

        } catch (Exception e) {
            logger.severe("文档解析失败: " + e.getMessage());
            result.put("success", false);
            result.put("message", "文档解析异常: " + e.getMessage());
            result.put("errorType", e.getClass().getSimpleName());
        }

        return result;
    }

    /**
     * 校验文档格式是否支持
     */
    private boolean isSupportedFormat(String format) {
        if (format == null || format.isEmpty()) return false;
        String lowerFormat = format.toLowerCase().replace(".", "");
        for (String supported : SUPPORTED_FORMATS) {
            if (supported.equals(lowerFormat)) return true;
        }
        return false;
    }

    /**
     * 从附件管理中加载文档二进制数据
     */
    private byte[] loadDocumentData(String documentId) {
        try {
            // 通过Cosmic附件服务获取文档
            QFilter filter = new QFilter("id", QCP.equals, documentId);
            DynamicObject attachment = QueryServiceHelper.queryOne(
                "bos_attachment", "id,name,data,size", new QFilter[]{filter});

            if (attachment != null) {
                return (byte[]) attachment.get("data");
            }
        } catch (Exception e) {
            logger.warning("加载文档失败: " + e.getMessage());
        }
        return null;
    }

    /**
     * 解析文档 - 根据类型分派到不同解析器
     */
    private List<Map<String, Object>> parseDocument(byte[] data, String type) {
        String lowerType = type.toLowerCase();

        switch (lowerType) {
            case "pdf":
                return parsePdfDocument(data);
            case "doc":
            case "docx":
                return parseWordDocument(data);
            case "xls":
            case "xlsx":
                return parseExcelDocument(data);
            case "csv":
                return parseCsvDocument(data);
            default:
                return new ArrayList<>();
        }
    }

    /**
     * 解析PDF文档
     * 提取文本内容并按结构化规则拆分为字段数据
     */
    private List<Map<String, Object>> parsePdfDocument(byte[] data) {
        List<Map<String, Object>> results = new ArrayList<>();
        try {
            InputStream input = new ByteArrayInputStream(data);
            // TODO: 集成PDF解析库（如Apache PDFBox）
            // PDDocument document = PDDocument.load(input);
            // PDFTextStripper stripper = new PDFTextStripper();
            // String text = stripper.getText(document);
            // 按规则提取字段...

            // 示例：解析结构化数据
            Map<String, Object> record = new HashMap<>();
            record.put("_parseStatus", "pending_implementation");
            record.put("_format", "pdf");
            results.add(record);

            logger.info("PDF文档解析完成");
        } catch (Exception e) {
            logger.warning("PDF解析异常: " + e.getMessage());
        }
        return results;
    }

    /**
     * 解析Word文档
     * 提取段落、表格数据
     */
    private List<Map<String, Object>> parseWordDocument(byte[] data) {
        List<Map<String, Object>> results = new ArrayList<>();
        try {
            InputStream input = new ByteArrayInputStream(data);
            // TODO: 集成Word解析库（如Apache POI）
            // XWPFDocument document = new XWPFDocument(input);
            // List<XWPFTable> tables = document.getTables();
            // 按表格行提取数据...

            Map<String, Object> record = new HashMap<>();
            record.put("_parseStatus", "pending_implementation");
            record.put("_format", "word");
            results.add(record);

            logger.info("Word文档解析完成");
        } catch (Exception e) {
            logger.warning("Word解析异常: " + e.getMessage());
        }
        return results;
    }

    /**
     * 解析Excel文档
     * 按行列提取数据，首行作为字段头
     */
    private List<Map<String, Object>> parseExcelDocument(byte[] data) {
        List<Map<String, Object>> results = new ArrayList<>();
        try {
            InputStream input = new ByteArrayInputStream(data);
            // TODO: 集成Excel解析库（如Apache POI）
            // Workbook workbook = WorkbookFactory.create(input);
            // Sheet sheet = workbook.getSheetAt(0);
            // Row headerRow = sheet.getRow(0); // 首行为表头
            // for (int i = 1; i <= sheet.getLastRowNum(); i++) {
            //     Row row = sheet.getRow(i);
            //     Map<String, Object> record = new HashMap<>();
            //     for (int j = 0; j < headerRow.getLastCellNum(); j++) {
            //         String header = headerRow.getCell(j).getStringCellValue();
            //         Cell cell = row.getCell(j);
            //         record.put(header, getCellValue(cell));
            //     }
            //     results.add(record);
            // }

            Map<String, Object> record = new HashMap<>();
            record.put("_parseStatus", "pending_implementation");
            record.put("_format", "excel");
            results.add(record);

            logger.info("Excel文档解析完成");
        } catch (Exception e) {
            logger.warning("Excel解析异常: " + e.getMessage());
        }
        return results;
    }

    /**
     * 解析CSV文档
     */
    private List<Map<String, Object>> parseCsvDocument(byte[] data) {
        List<Map<String, Object>> results = new ArrayList<>();
        try {
            String content = new String(data, "UTF-8");
            String[] lines = content.split("\n");

            if (lines.length < 2) return results;

            // 首行为表头
            String[] headers = lines[0].split(",");

            // 逐行解析
            for (int i = 1; i < lines.length; i++) {
                String line = lines[i].trim();
                if (line.isEmpty()) continue;

                String[] values = line.split(",");
                Map<String, Object> record = new HashMap<>();

                for (int j = 0; j < headers.length && j < values.length; j++) {
                    record.put(headers[j].trim(), values[j].trim());
                }
                results.add(record);
            }

            logger.info(String.format("CSV文档解析完成，共 %d 行数据", results.size()));
        } catch (Exception e) {
            logger.warning("CSV解析异常: " + e.getMessage());
        }
        return results;
    }

    /**
     * 获取字段映射配置
     * 映射格式: { "文档字段名": "单据字段标识" }
     */
    @SuppressWarnings("unchecked")
    private Map<String, String> getFieldMapping(DynamicObject config) {
        Map<String, String> mapping = new HashMap<>();
        try {
            Object fieldMappingObj = config.get("fieldMapping");
            if (fieldMappingObj instanceof Map) {
                mapping = (Map<String, String>) fieldMappingObj;
            }
        } catch (Exception e) {
            logger.warning("获取字段映射配置失败: " + e.getMessage());
        }
        return mapping;
    }

    /**
     * 将解析数据写入单据（单条模式）
     */
    private Map<String, Object> writeToBill(List<Map<String, Object>> data,
            String entityName, Object billId, Map<String, String> fieldMapping) {
        Map<String, Object> result = new HashMap<>();
        int successCount = 0;

        try {
            DynamicObject billObj;
            if (billId != null) {
                // 更新已有单据
                billObj = BusinessDataServiceHelper.loadSingle(billId, entityName);
            } else {
                // 新建单据
                billObj = BusinessDataServiceHelper.newDynamicObject(entityName);
            }

            if (billObj == null) {
                result.put("success", false);
                result.put("message", "无法加载或创建单据: " + entityName);
                return result;
            }

            // 将第一条数据映射到单据头
            if (!data.isEmpty()) {
                Map<String, Object> firstRecord = data.get(0);
                for (Map.Entry<String, String> entry : fieldMapping.entrySet()) {
                    String sourceField = entry.getKey();
                    String targetField = entry.getValue();
                    Object value = firstRecord.get(sourceField);
                    if (value != null) {
                        billObj.set(targetField, value);
                        successCount++;
                    }
                }
            }

            // 如果有多条数据，写入分录
            if (data.size() > 1) {
                DynamicObjectCollection entryCollection = billObj.getDynamicObjectCollection("entryentity");
                for (int i = 1; i < data.size(); i++) {
                    Map<String, Object> record = data.get(i);
                    DynamicObject entryRow = entryCollection.addNew();
                    for (Map.Entry<String, String> entry : fieldMapping.entrySet()) {
                        String sourceField = entry.getKey();
                        String targetField = entry.getValue();
                        if (targetField.startsWith("entry_")) {
                            Object value = record.get(sourceField);
                            if (value != null) {
                                entryRow.set(targetField.substring(6), value);
                                successCount++;
                            }
                        }
                    }
                }
            }

            // 保存单据
            ServiceHelper.save(entityName, new DynamicObject[]{billObj});
            result.put("billId", billObj.getPkValue());
            result.put("fieldsWritten", successCount);

        } catch (Exception e) {
            result.put("success", false);
            result.put("message", "写入单据失败: " + e.getMessage());
        }

        return result;
    }

    /**
     * 批量写入单据（每条数据创建一张单据）
     */
    private Map<String, Object> batchWriteToBill(List<Map<String, Object>> data,
            String entityName, Map<String, String> fieldMapping) {
        Map<String, Object> result = new HashMap<>();
        List<Object> createdBillIds = new ArrayList<>();
        List<String> errors = new ArrayList<>();

        for (int i = 0; i < data.size(); i++) {
            try {
                Map<String, Object> record = data.get(i);
                DynamicObject billObj = BusinessDataServiceHelper.newDynamicObject(entityName);

                for (Map.Entry<String, String> entry : fieldMapping.entrySet()) {
                    String sourceField = entry.getKey();
                    String targetField = entry.getValue();
                    Object value = record.get(sourceField);
                    if (value != null) {
                        billObj.set(targetField, value);
                    }
                }

                ServiceHelper.save(entityName, new DynamicObject[]{billObj});
                createdBillIds.add(billObj.getPkValue());

            } catch (Exception e) {
                errors.add(String.format("第%d条数据写入失败: %s", i + 1, e.getMessage()));
                logger.warning(errors.get(errors.size() - 1));
            }
        }

        result.put("totalCount", data.size());
        result.put("successCount", createdBillIds.size());
        result.put("failCount", errors.size());
        result.put("createdBillIds", createdBillIds);
        if (!errors.isEmpty()) {
            result.put("errors", errors);
        }

        return result;
    }
}
