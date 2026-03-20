import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import admin from "firebase-admin";
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read firebase config
const firebaseConfig = JSON.parse(fs.readFileSync(path.join(process.cwd(), "firebase-applet-config.json"), "utf8"));

// Initialize Firebase Admin
// Note: In Cloud Run, it should pick up credentials automatically if configured.
// For local/preview, we might need a service account, but we'll try with projectId.
try {
  admin.initializeApp({
    projectId: firebaseConfig.projectId,
  });
} catch (error) {
  console.error("Firebase Admin initialization error:", error);
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API to update user password
  app.post("/api/admin/update-password", async (req, res) => {
    const { uid, newPassword, idToken } = req.body;

    if (!uid || !newPassword || !idToken) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    try {
      // Verify the requester is an admin
      const decodedToken = await admin.auth().verifyIdToken(idToken);
      const requesterUid = decodedToken.uid;

      // Check if the requester is an admin in Firestore
      const db = admin.firestore(firebaseConfig.firestoreDatabaseId);
      const userDoc = await db.collection("users").doc(requesterUid).get();
      const userData = userDoc.data();

      if (!userData || (userData.role !== "Admin General" && userData.role !== "Admin")) {
        return res.status(403).json({ error: "Unauthorized: Only admins can update passwords" });
      }

      // Update the user's password in Auth
      await admin.auth().updateUser(uid, {
        password: newPassword,
      });

      res.json({ success: true });
    } catch (error: any) {
      console.error("Error updating password:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
