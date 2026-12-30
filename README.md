# Mrs. Homebaker: one-time setup

Keep all these files together in one folder.

1. **Database:** Supabase Dashboard -> SQL Editor. Paste all of `supabase-setup.sql` and click Run.
2. **Admin password:** Authentication -> Users -> Add user -> Create new user.
   - Email: `admin@mrshomebaker.local`
   - Password: a new, long one (do not reuse the old key)
   - Tick **Auto Confirm User**
3. **Block sign-ups:** Authentication -> Sign In / Providers -> turn off **Allow new users to sign up**.
4. **Key:** Settings -> API Keys. Copy the **Publishable key** into `config.js`.
   Never put a secret key (`sb_secret_...`) in these files.
5. Upload the whole folder to your web host.
6. Once the new site works, disable the legacy API keys on the API Keys page
   (first make sure nothing else of yours uses them).

To change the password later: run this in the SQL Editor, then delete the query.

```sql
update auth.users
set encrypted_password = extensions.crypt('YOUR-NEW-PASSWORD', extensions.gen_salt('bf'))
where email = 'admin@mrshomebaker.local';
```
