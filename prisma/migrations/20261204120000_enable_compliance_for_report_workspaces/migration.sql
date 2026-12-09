-- Existing curated workspaces that already had the complete Reports module
-- should inherit the new compliance route introduced in that module.
UPDATE "School"
SET
  "allowedRoutes" = array_append("allowedRoutes", 'compliance'),
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "routeAccessRestricted" = TRUE
  AND NOT ('compliance' = ANY("allowedRoutes"))
  AND 'reports' = ANY("allowedRoutes")
  AND 'management-analytics' = ANY("allowedRoutes")
  AND 'presentation' = ANY("allowedRoutes");
