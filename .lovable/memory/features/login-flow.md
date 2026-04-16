---
name: Login Flow
description: Single-step email/password login with automatic role and clinic detection
type: feature
---
- Single login: email + password only (no clinic login step, no role selection step)
- After auth, AuthContext auto-fetches role via `get_user_role` RPC and clinic_id/clinicName from profiles+clinics tables
- No more localStorage for clinicId/clinicName — derived from DB on every session
- Signup creates clinic + admin user via `register-clinic` edge function (no clinic password needed)
- Staff created by admin via `register-staff` edge function, auto-linked to admin's clinic
