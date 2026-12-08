-- SQL Schema for Entity-Attribute-Value (EAV) & Nested Hierarchy Storage
-- Complete Unified Schema

-- Cleanup existing tables for a fresh start (Reset Capability)
IF OBJECT_ID('ResourceAttributeValue', 'U') IS NOT NULL DROP TABLE ResourceAttributeValue;
IF OBJECT_ID('AttributeCollectionMember', 'U') IS NOT NULL DROP TABLE AttributeCollectionMember;
IF OBJECT_ID('AttributeCollectionAccess', 'U') IS NOT NULL DROP TABLE AttributeCollectionAccess;
IF OBJECT_ID('AttributeCollection', 'U') IS NOT NULL DROP TABLE AttributeCollection;
IF OBJECT_ID('Dispatches', 'U') IS NOT NULL DROP TABLE Dispatches;
IF OBJECT_ID('Events', 'U') IS NOT NULL DROP TABLE Events;
IF OBJECT_ID('Clients', 'U') IS NOT NULL DROP TABLE Clients;
IF OBJECT_ID('ContactMethods', 'U') IS NOT NULL DROP TABLE ContactMethods;
IF OBJECT_ID('ResourceAttribute', 'U') IS NOT NULL DROP TABLE ResourceAttribute;
IF OBJECT_ID('Employees', 'U') IS NOT NULL DROP TABLE Employees;
GO

-- 1. Employees & Contact Methods
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Employees')
BEGIN
    CREATE TABLE Employees (
        Id NVARCHAR(50) PRIMARY KEY,
        FirstName NVARCHAR(100) NOT NULL,
        LastName NVARCHAR(100) NOT NULL,
        Title NVARCHAR(100),
        Phone NVARCHAR(50),
        Email NVARCHAR(100),
        Location NVARCHAR(200),
        Status NVARCHAR(20) DEFAULT 'ACTIVE', -- 'ACTIVE', 'INACTIVE', 'ON LEAVE'
        SystemSetup NVARCHAR(50),
        Department NVARCHAR(100),
        HdcVector VARBINARY(1024),
        LastUpdate DATETIME DEFAULT GETDATE()
    );
END

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'ContactMethods')
BEGIN
    CREATE TABLE ContactMethods (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        EmployeeId NVARCHAR(50) NOT NULL FOREIGN KEY REFERENCES Employees(Id),
        Type NVARCHAR(50) NOT NULL, -- 'Phone', 'Email', 'Signal', etc.
        Value NVARCHAR(200) NOT NULL,
        Verified BIT DEFAULT 0
    );
END

-- 2. Clients, Events & Dispatches
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Clients')
BEGIN
    CREATE TABLE Clients (
        Id NVARCHAR(50) PRIMARY KEY,
        Name NVARCHAR(200) NOT NULL
    );
END

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Events')
BEGIN
    CREATE TABLE Events (
        Id NVARCHAR(50) PRIMARY KEY,
        ClientId NVARCHAR(50) FOREIGN KEY REFERENCES Clients(Id),
        Title NVARCHAR(200) NOT NULL,
        Location NVARCHAR(300),
        CallType NVARCHAR(100),
        Priority NVARCHAR(50),
        Department NVARCHAR(100),
        HdcVector VARBINARY(1024)
    );
END

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Dispatches')
BEGIN
    CREATE TABLE Dispatches (
        Id NVARCHAR(50) PRIMARY KEY,
        EmployeeId NVARCHAR(50) FOREIGN KEY REFERENCES Employees(Id),
        EventId NVARCHAR(50) FOREIGN KEY REFERENCES Events(Id),
        DateArrived DATETIME NULL,
        DateReleased DATETIME NULL,
        Status NVARCHAR(50) DEFAULT 'Scheduled',
        Position NVARCHAR(100),
        RateType NVARCHAR(50),
        Rate DECIMAL(18,2),
        Deleted BIT NOT NULL DEFAULT 0
    );
END

-- 3. Resource Attributes (Nested EAV Hierarchy & HDC Metadata Storage)
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'ResourceAttribute')
BEGIN
    CREATE TABLE ResourceAttribute (
        AttributeId INT IDENTITY(1000,1) PRIMARY KEY,
        AttributeName NVARCHAR(255) NOT NULL,
        AttributeDisplayName NVARCHAR(MAX) NOT NULL,
        SortOrder DECIMAL(18, 6),
        Created DATETIME DEFAULT GETDATE(),
        CreatedBy NVARCHAR(100),
        Updated DATETIME DEFAULT GETDATE(),
        UpdatedBy NVARCHAR(100),
        Inactive BIT DEFAULT 0,
        Deleted BIT DEFAULT 0,
        AttributeTypeId INT, -- 0=Text, 1=Date, 2=Dropdown, 3=Number, 4=Checkbox, 10=Folder, 11=Card
        ParentAttributeId INT FOREIGN KEY REFERENCES ResourceAttribute(AttributeId),
        IsCalculated BIT DEFAULT 0,
        IsIntegrated BIT DEFAULT 0,
        AttributeOptions NVARCHAR(MAX), -- JSON array for dropdown options
        HdcVector VARBINARY(1024)
    );
END

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'ResourceAttributeValue')
BEGIN
    CREATE TABLE ResourceAttributeValue (
        ResourceAttributeValueId INT IDENTITY(1,1) PRIMARY KEY,
        EmployeeId NVARCHAR(50) NOT NULL FOREIGN KEY REFERENCES Employees(Id),
        AttributeId INT NOT NULL FOREIGN KEY REFERENCES ResourceAttribute(AttributeId),
        AttributeValue NVARCHAR(MAX),
        Created DATETIME DEFAULT GETDATE(),
        Updated DATETIME DEFAULT GETDATE(),
        Deleted BIT DEFAULT 0,
        UpdatedBy NVARCHAR(100)
    );
END
GO

-- 4. Attribute Collections
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'AttributeCollection')
BEGIN
    CREATE TABLE AttributeCollection (
        CollectionId INT IDENTITY(1,1) PRIMARY KEY,
        CollectionName NVARCHAR(255) NOT NULL,
        Created DATETIME DEFAULT GETDATE(),
        CreatedBy NVARCHAR(100),
        Updated DATETIME DEFAULT GETDATE(),
        Deleted BIT DEFAULT 0
    );
END

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'AttributeCollectionMember')
BEGIN
    CREATE TABLE AttributeCollectionMember (
        CollectionMemberId INT IDENTITY(1,1) PRIMARY KEY,
        CollectionId INT NOT NULL FOREIGN KEY REFERENCES AttributeCollection(CollectionId),
        AttributeId INT NOT NULL FOREIGN KEY REFERENCES ResourceAttribute(AttributeId)
    );
END

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'AttributeCollectionAccess')
BEGIN
    CREATE TABLE AttributeCollectionAccess (
        CollectionAccessId INT IDENTITY(1,1) PRIMARY KEY,
        CollectionId INT NOT NULL FOREIGN KEY REFERENCES AttributeCollection(CollectionId),
        AppUserId NVARCHAR(100) NOT NULL,
        AccessType NVARCHAR(50) DEFAULT 'Read'
    );
END
GO
