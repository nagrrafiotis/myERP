// The Google Drive backup: a script in the admin's own Google account reads the data with a read-only key.
import script from "@/lib/driveBackupScript.gs.txt?raw";
import { supabase } from "./supabaseClient";

const call = async (name) => {
  const { data, error } = await supabase.rpc(name);
  if (error) throw new Error(error.message);
  return data;
};

export const driveStatus = () => call("backup_status");
export const disconnectDrive = () => call("delete_backup_key");
export async function newDriveScript() {
  const key = await call("create_backup_key");
  return script.replace("__KEY__", key).replace("__ADDRESS__", `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/backup`);
}
