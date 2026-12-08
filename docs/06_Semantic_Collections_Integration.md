# Semantic Collections Integration

## Architecture Overview
This document outlines the backend integration of the **.NET Hybrid HDC Semantic Engine** (Tiktoken BPE Subwords + N-grams) into **HyperERP** to power the dynamic Suggested Collections feature.

Rather than relying on brittle UI mocks or keyword filtering, this implementation uses Hyperdimensional Computing (HDC) to build fixed-size 8,192-bit representations of context packets containing hierarchy paths, schema metadata, and usage activity.

## 1. SQL Database Extensions

SQL Server serves as both the structured Entity-Attribute-Value (EAV) store and the vector payload repository.

1. **`ResourceAttribute` (`HdcVector VARBINARY(1024)`):** Stores the encoded 8,192-bit context-packet vector for each attribute definition.
2. **`vw_ResourceAttributeContext` View:** Flattens the nested relational hierarchy (`Folder > Card > Attribute`), collecting `AttributeName`, `AttributeDisplayName`, `TypeName`, and `AttributeOptions`.
3. **`sp_GetSemanticSuggestions` Procedure:** Returns stored attribute IDs and `HdcVector` hex payloads from `ResourceAttribute` for batch Hamming similarity ranking against candidate queries.

## 2. Orthogonal Path & Sequence Encoding

To capture physical layout (`Folder > Subfolder > Card > Attribute`), the gateway invokes the HDC Engine's `/encode-context-packet` endpoint with `SequencePath` and `SequenceWeight`.

* **Permutation over Binding:** Each hierarchical segment is encoded and cyclically shifted (permuted) based on its tree depth.
* **Order Preservation:** Structurally guarantees that `Folder A > Folder B` is orthogonal to `Folder B > Folder A`.
* **Final Bundling:** The sequence trace anchors the textual descriptors (`AttributeDisplayName`, `AttributeName`, `TypeName`, `AttributeOptions`) so semantic matches respect UI hierarchy groupings.

## 3. Data Seeding Script

**Location:** `src/scripts/seed_semantic_vectors.ts`

To populate or refresh HDC vectors across the attribute catalogue:
1. **Extracts** the flattened context payload from `vw_ResourceAttributeContext`.
2. **Encodes** combined metadata and `SequencePath` hierarchy via `POST /encode-context-packet`.
3. **Updates** `ResourceAttribute.HdcVector` (`VARBINARY(1024)`) and re-encodes `Events.HdcVector` in aligned 4-slot weighted row space (`Department=3, CallType=2, Location=2, Priority=2`).

## 4. API Endpoints (`src/server.ts`)

`GET /api/suggested-collections` computes five live collections per request:

1. **Your Activity (`sem-1`):** Queries the viewer's last 5 distinct edited attributes, encodes their `Folder > Card` context packet, and returns the 3 closest catalogue attributes.
2. **Department Activity (`sem-2`):** Pulls up to 10 attributes edited in the last 30 days by colleagues in the viewer's department and encodes them into a single context packet.
3. **Role Profile (`sem-3`):** Inspects up to 25 peers sharing the subject's `Title` or `Department` to surface populated attributes the subject is missing.
4. **Areas of Concern (`sem-4`):** Encodes a `Compliance & Safety > Background & Screening` context packet (`License Expiry Status`, `Background Check Status`, `Drug Screen Status`, `MVR Status`, `Open Audit Findings`, `Safety Compliance Incidents`) to flag risk and screening attributes.
5. **Subject Missing Fields (`sem-5`):** Runs a pure SQL peer-overlap query to surface common attributes populated on the 5 most similar employees that the current subject is missing.
