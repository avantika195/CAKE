# Mrs. Homebaker: setup and admin editing

Keep all these files together in one folder.

1. **Database:** Supabase Dashboard -> SQL Editor. Paste all of `supabase-setup.sql` and click Run. If the menu table is already set up, run this updated SQL again; it preserves the saved menu and creates the site-content table.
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

## Admin editing

Click the discreet three-dot button at the bottom-right of the site and sign in
with the admin account. The admin panel can:

- Add, edit, and remove text-only menu cards; menu cards do not contain images.
- Add, edit, and remove Gallery images, including their descriptions.
- Add, edit, and remove customer reviews. Reviews are published only by the
  signed-in admin; visitors cannot submit them.
- Edit the Gallery and Reviews headings, and all Contact section text, links,
  feature labels, and background images.

Use publicly accessible `https://` image URLs for Gallery and Contact background
images. Changes are saved to Supabase and synchronized to visitors.
Do not use the Reset Sample Menu button unless you intend to replace the entire
menu with the original sample cards.

To change the password later: run this in the SQL Editor, then delete the query.

```sql
update auth.users
set encrypted_password = extensions.crypt('YOUR-NEW-PASSWORD', extensions.gen_salt('bf'))
where email = 'admin@mrshomebaker.local';
```
