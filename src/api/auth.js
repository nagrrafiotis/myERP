import { supabase, isDemo } from "./supabaseClient";
import { store } from "./entities";
import { signFiles, unsignFiles } from "./files";

const OWN_FIELDS = ["full_name", "logo_url", "last_settings_saved_date", "last_backup_download_date"];
const DEMO_ID = "demo-user";
const signInNeeded = () => Object.assign(new Error("Authentication required"), { status: 401 });

async function currentId() {
  if (isDemo) return DEMO_ID;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id;
}

export const auth = {
  async me() {
    const id = await currentId();
    if (!id) throw signInNeeded();
    const [user] = await store.list("app_user", { filter: { id }, limit: 1 });
    if (!user) throw signInNeeded();
    return isDemo ? user : (await signFiles([user]))[0];
  },
  async updateMe(changes) {
    const own = Object.fromEntries(Object.entries(changes).filter(([k]) => OWN_FIELDS.includes(k)));
    if (Object.keys(own).length) await store.update("app_user", await currentId(), unsignFiles(own));
  },
  isAuthenticated: async () => !!(await currentId()),
  async logout() {
    if (!isDemo) await supabase.auth.signOut();
  },
  // The login screen shows by itself whenever nobody is signed in.
  redirectToLogin() {},
};
