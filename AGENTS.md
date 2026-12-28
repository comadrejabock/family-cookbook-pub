# Architecture rules
- Preserve stable stored photo locations and resolve private recipe photos through the shared authenticated photo helper; this keeps legacy recipes usable without persisting expiring links.
- Keep the existing profile role fields for compatibility and enforce privilege changes with the database trigger; never rely on editable UI state for permissions.
- Soft-delete book recipe selections and upsert their positions; this keeps selection recovery and ordering without deleting recipe references.
