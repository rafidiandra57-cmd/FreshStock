import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    openapi: "3.1.0",
    info: { title: "SmartStock WMS Enterprise API", version: "1.0.0" },
    servers: [{ url: "/api/v1" }],
  });
}
