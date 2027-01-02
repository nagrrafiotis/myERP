// Same shape as the old Base44 client, so the screens did not have to change.
// Everything behind it now runs on Supabase.
import { attachUndo } from "@/lib/entityUndoWrapper";
import { entities } from "./entities";
import { auth } from "./auth";
import { uploadFile } from "./files";
import { isDemo } from "./supabaseClient";

const notYet = (what) => async () => {
  throw new Error(`${what} δεν έχει συνδεθεί ακόμα στη νέα έκδοση.`);
};
const upload = ({ file }) => (isDemo ? { file_url: URL.createObjectURL(file) } : uploadFile(file));
const scan = notYet("Το σκανάρισμα με AI");

export const base44 = {
  entities,
  auth,
  integrations: {
    Core: {
      UploadFile: async (args) => upload(args),
      UploadPublicFile: async (args) => upload(args),
      InvokeLLM: scan,
      ExtractDataFromUploadedFile: scan,
    },
  },
  functions: {
    invoke: async (name) => (name === "getGoogleAccountInfo" ? { data: { connected: false } } : notYet("Η σύνδεση με το Google")()),
  },
};

attachUndo(base44);
