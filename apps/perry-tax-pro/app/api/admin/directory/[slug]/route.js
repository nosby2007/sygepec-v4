import { directoryAdminRoute, readJson } from "@/lib/directory-api";
import { deleteListing, saveListing } from "@/lib/directory";

export const PUT = async (req, { params }) => {
  const { slug } = await params;
  return directoryAdminRoute(req, async (session) => saveListing(session, slug, await readJson(req)));
};

export const DELETE = async (req, { params }) => {
  const { slug } = await params;
  return directoryAdminRoute(req, (session) => deleteListing(session, slug));
};
