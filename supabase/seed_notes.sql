-- After creating users in Auth, promote one to admin:
-- update public.profiles set role = 'admin', display_name = 'Admin' where id = '<user-uuid>';

-- Or set role at signup via user metadata:
-- { "role": "admin", "display_name": "Admin" }
