-- Views and Stored Procedures for HDC Semantic Engine
-- Ensure this is run after sql/eav_relational_schema.sql

-- 1. Context View for generating Hybrid HDC Vectors
-- Flattens the nested hierarchy (Folder > Card > Attribute) and formatting details
CREATE OR ALTER VIEW vw_ResourceAttributeContext AS
SELECT 
    a.AttributeId AS AttributeId,
    a.AttributeName AS Name,
    a.AttributeDisplayName AS DisplayName,
    a.AttributeTypeId AS TypeId,
    CASE a.AttributeTypeId 
        WHEN 0 THEN 'Text'
        WHEN 1 THEN 'Date'
        WHEN 2 THEN 'Dropdown'
        WHEN 3 THEN 'Number'
        WHEN 4 THEN 'Checkbox'
        ELSE 'Unknown'
    END AS TypeName,
    a.AttributeOptions AS Options,
    a.IsCalculated,
    a.IsIntegrated,
    c.AttributeDisplayName AS CardName,
    fol.AttributeDisplayName AS FolderName
FROM ResourceAttribute a
LEFT JOIN ResourceAttribute c ON a.ParentAttributeId = c.AttributeId AND c.AttributeTypeId = 11
LEFT JOIN ResourceAttribute fol ON c.ParentAttributeId = fol.AttributeId AND fol.AttributeTypeId = 10
WHERE a.Deleted = 0 
  AND a.Inactive = 0 
  AND a.AttributeTypeId NOT IN (10, 11); -- Exclude Folders and Cards themselves from the attribute list result
GO

-- 2. Semantic Retrieval Procedure
-- Fetches candidate attribute vectors for similarity ranking in the HDC Engine
CREATE OR ALTER PROCEDURE sp_GetSemanticSuggestions
AS
BEGIN
    SET NOCOUNT ON;

    SELECT 
        AttributeId,
        CONVERT(VARCHAR(MAX), HdcVector, 1) AS HdcVectorHex -- Return as '0x...' for .NET consumption
    FROM ResourceAttribute
    WHERE HdcVector IS NOT NULL
      AND Deleted = 0
      AND Inactive = 0;
END;
GO

-- 3. Audit Layer: Immutable Holographic Snapshots
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'DispatchSnapshots')
BEGIN
    CREATE TABLE DispatchSnapshots (
        Id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        DispatchId NVARCHAR(50) NOT NULL,
        SnapshotText NVARCHAR(MAX),
        Vector VARBINARY(MAX),
        AuditBreakdown NVARCHAR(MAX),
        CreatedAt DATETIME DEFAULT GETDATE()
    );
END;
GO

-- 4. Semantic Aggregation View
-- Flattens employee identity, history, and EAV attributes into a queryable semantic profile
CREATE OR ALTER VIEW v_SemanticEmployeeProfile AS
SELECT 
    e.Id as EmployeeId,
    e.FirstName, 
    e.LastName, 
    e.Title, 
    e.Department, 
    e.Location,
    e.Status,
    e.HdcVector,
    ISNULL((
        SELECT STRING_AGG(
            CAST(
                evt.Title + ' [' + ISNULL(evt.CallType, '') + ' | ' + ISNULL(evt.Department, '') + ' | ' + ISNULL(evt.Location, '') + ' | ' + ISNULL(evt.Priority, '') + '] (End: ' + ISNULL(CONVERT(VARCHAR, d.DateReleased, 23), 'OPEN') + ')'
                AS VARCHAR(MAX)
            ), ' | '
        ) 
        FROM Dispatches d 
        JOIN Events evt ON d.EventId = evt.Id 
        WHERE d.EmployeeId = e.Id AND d.Deleted = 0
    ), 'No History') as DispatchHistory,
    ISNULL((
        SELECT STRING_AGG(CAST('[' + ISNULL(fol.AttributeDisplayName, 'ROOT') + ' > ' + ISNULL(c.AttributeDisplayName, 'CORE') + '] ' + a.AttributeDisplayName + ': ' + ISNULL(rv.AttributeValue, 'N/A') AS VARCHAR(MAX)), ' | ') 
        FROM ResourceAttributeValue rv 
        JOIN ResourceAttribute a ON rv.AttributeId = a.AttributeId 
        LEFT JOIN ResourceAttribute c ON a.ParentAttributeId = c.AttributeId AND c.AttributeTypeId = 11
        LEFT JOIN ResourceAttribute fol ON c.ParentAttributeId = fol.AttributeId AND fol.AttributeTypeId = 10
        WHERE rv.EmployeeId = e.Id AND rv.Deleted = 0
    ), 'No Skills') as CustomFields
FROM Employees e;
GO
