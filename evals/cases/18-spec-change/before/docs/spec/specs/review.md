# Review flag on a row

## ADDED Requirements

### Requirement: Review flag
The system SHALL expose, for every record, whether it has been reviewed.

#### Scenario: Unreviewed record reads as unreviewed
- **WHEN** a record has never been marked
- **THEN** the record reports reviewed as false

## MODIFIED Requirements

### Requirement: Export columns
The export SHALL include every business column of the record.

<!-- was: The export SHALL include every business column of the record. -->

### Requirement: Batch listing
The batch listing SHALL show the first 50 records, newest first.