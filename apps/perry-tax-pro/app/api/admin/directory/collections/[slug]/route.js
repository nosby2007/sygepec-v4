import { directoryAdminRoute, readJson } from "@/lib/directory-api";
import { deleteCollection, saveCollection } from "@/lib/directory-promo";

export async function PUT(req, { params }) {
  return directoryAdminRoute(req, async (session) => saveCollection(session, (await params).slug, await readJson(req)));
}

export async function DELETE(req, { params }) {
  return directoryAdminRoute(req, async () => deleteCollection((await params).slug));
}