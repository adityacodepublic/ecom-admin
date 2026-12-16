import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";

import prismadb from "@/lib/prismadb";

export const LAST_STORE_COOKIE = "last_admin_store";

export default async function SetupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { userId, redirectToSignIn } = await auth();

  if (!userId) {
    return redirectToSignIn();
  }

  const accessFilter = { OR: [{ userId }, { members: { some: { userId } } }] };
  const lastStoreId = (await cookies()).get(LAST_STORE_COOKIE)?.value?.trim();

  if (lastStoreId) {
    const remembered = await prismadb.store.findFirst({
      where: { id: lastStoreId, ...accessFilter },
      select: { id: true },
    });
    if (remembered) redirect(`/${remembered.id}`);
  }

  const store = await prismadb.store.findFirst({
    where: accessFilter,
    select: { id: true },
  });

  if (store) {
    redirect(`/${store.id}`);
  }

  return <>{children}</>;
}
