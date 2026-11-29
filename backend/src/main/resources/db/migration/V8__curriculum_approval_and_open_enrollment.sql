-- Two choices per programme, made by the administrator:
--   content_approval_required: teachers' content waits for an administrator (true) or is published directly (false)
--   open_enrollment:           students join in one click (true) or wait for an administrator (false)
-- They replace the platform-wide setting content.approval-required, whose value becomes the starting point.

ALTER TABLE curriculum ADD COLUMN content_approval_required BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE curriculum ADD COLUMN open_enrollment BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE curriculum SET content_approval_required = FALSE
WHERE EXISTS (SELECT 1 FROM platform_setting WHERE setting_key = 'content.approval-required' AND value = 'false');

DELETE FROM platform_setting WHERE setting_key = 'content.approval-required';
