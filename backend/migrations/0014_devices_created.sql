-- Lets the health check count new alert sign-ups per hour without reading every device.
CREATE INDEX IF NOT EXISTS idx_devices_created ON devices (created_at);
