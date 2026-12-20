import { afterAll, vi } from "vitest";

import { prisma } from "../lib/prisma";
import { pastikanBasisDataUji } from "./basis-data-uji";

// Paket ini sengaja melempar galat di luar server Next.js.
vi.mock("server-only", () => ({}));

pastikanBasisDataUji();

afterAll(() => prisma.$disconnect());
