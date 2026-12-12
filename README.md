# ResideHub — Apartment Management System

**Course:** Web Application Development  
**Team Number:** C3-4  
**Team Members:**
1. Saksham – R25EJ131
2. Samarth – R25EJ132
3. Samiulla – R25EJ133
4. Sankalp – R25EJ134

---

## Technology Stack

- **Frontend:** React 18, Vite, JavaScript, Tailwind CSS, React Router v6, Lucide React icons, Recharts
- **Backend & Database:** Supabase Authentication, Supabase PostgreSQL (9 relational tables), Row Level Security (RLS), PL/pgSQL triggers & RPCs, Supabase Storage (`maintenance-attachments`, `notice-attachments`)
- **Testing & Quality:** ESLint (`npm run lint`), Node.js Test Runner (`npm test`), Vite Production Build (`npm run build`)

---

## Database Schema (`supabase/`)

Run the SQL scripts in your Supabase Dashboard **SQL Editor** in order:
1. `supabase/schema.sql` — Creates all 9 tables (`profiles`, `apartments`, `residents`, `maintenance_requests`, `maintenance_updates`, `notices`, `facilities`, `facility_bookings`, `notifications`), triggers, and `get_facility_booked_slots()` RPC.
2. `supabase/rls_policies.sql` — Enables RLS on all tables and creates Storage buckets & access policies.
3. `supabase/seed.sql` — Inserts sample apartments, pre-registered residents, facilities, and community notices.

After registering your Administrator account in the app, promote it in the Supabase SQL Editor:
```sql
UPDATE public.profiles
SET role = 'admin'
WHERE email = 'your-admin-email@example.com';
```

---

## Local Setup in VS Code

1. Install dependencies:
   ```powershell
   npm install
   ```
2. Copy `.env.example` to `.env` and add your Supabase credentials:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-public-anon-key
   ```
3. Start the development server:
   ```powershell
   npm run dev
   ```
4. Run linting, tests, and production build:
   ```powershell
   npm run lint
   npm test
   npm run build
   ```
