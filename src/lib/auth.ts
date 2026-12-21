import crypto from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "gb_session";
const SESSION_TTL_DAYS = 14;

export type AppRole = "CUSTOMER" | "FARMER" | "ADMIN";

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  defaultAddress: string | null;
  defaultCity: string | null;
  defaultPincode: string | null;
  farmProfile: {
    id: string;
    farmName: string;
    farmerName: string;
    village: string;
    district: string;
    distanceKm: number;
    bio: string;
    harvestSchedule: string;
    phone: string;
    isVerified: boolean;
  } | null;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export async function createSession(userId: string): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  await prisma.session.create({ data: { token, userId, expiresAt } });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
  return token;
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { token } }).catch(() => {});
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const session = await prisma.session.findUnique({
      where: { token },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            role: true,
            defaultAddress: true,
            defaultCity: true,
            defaultPincode: true,
            farmProfile: true,
          },
        },
      },
    });

    if (!session || session.expiresAt < new Date()) {
      if (session) {
        await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
      }
      return null;
    }

    return session.user;
  } catch {
    return null;
  }
}

export function canCustomerOrTokenViewOrder(params: {
  user: AuthenticatedUser | null;
  orderUserId: string | null;
  orderReceiptToken: string;
  orderCustomerPhone: string;
  providedToken?: string | null;
  providedPhone?: string | null;
}): boolean {
  const { user, orderUserId, orderReceiptToken, orderCustomerPhone, providedToken, providedPhone } =
    params;

  if (user?.role === "ADMIN") return true;
  if (user && orderUserId && user.id === orderUserId) return true;
  if (providedToken && providedToken === orderReceiptToken) return true;

  if (providedPhone) {
    const cleanInput = providedPhone.replace(/\D/g, "").slice(-10);
    const cleanStored = orderCustomerPhone.replace(/\D/g, "").slice(-10);
    if (cleanInput.length >= 8 && cleanInput === cleanStored) {
      return true;
    }
  }

  return false;
}
