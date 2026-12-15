-- The phone's time zone (IANA name such as "Asia/Dubai"), sent by app 1.1+. NULL = Indian time (older apps).
ALTER TABLE devices ADD COLUMN tz TEXT;
