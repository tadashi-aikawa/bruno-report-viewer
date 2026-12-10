import { describe, expect, it } from "vitest";
import {
  isAllowedHost,
  listensOnAllInterfaces,
  parseServeArgs,
  toBrowseUrl,
} from "./serveArgs";

describe("parseServeArgs の動作", () => {
  it.each([
    {
      name: "レポートだけなら既定のポートと127.0.0.1",
      argv: ["report.json"],
      expected: {
        reportPath: "report.json",
        port: 3000,
        hostname: "127.0.0.1",
        open: false,
      },
    },
    {
      name: "2つ目の位置引数をポートとして読む",
      argv: ["report.json", "3010"],
      expected: {
        reportPath: "report.json",
        port: 3010,
        hostname: "127.0.0.1",
        open: false,
      },
    },
    {
      name: "末尾の --open",
      argv: ["report.json", "3010", "--open"],
      expected: {
        reportPath: "report.json",
        port: 3010,
        hostname: "127.0.0.1",
        open: true,
      },
    },
    {
      name: "先頭の --open",
      argv: ["--open", "report.json"],
      expected: {
        reportPath: "report.json",
        port: 3000,
        hostname: "127.0.0.1",
        open: true,
      },
    },
    {
      name: "--host の値を位置引数に混ぜない",
      argv: ["--host", "0.0.0.0", "report.json", "3010"],
      expected: {
        reportPath: "report.json",
        port: 3010,
        hostname: "0.0.0.0",
        open: false,
      },
    },
    {
      name: "位置引数の間の --host",
      argv: ["report.json", "--host", "192.168.0.10", "3010", "--open"],
      expected: {
        reportPath: "report.json",
        port: 3010,
        hostname: "192.168.0.10",
        open: true,
      },
    },
    {
      name: "--host=<address> の形",
      argv: ["report.json", "--host=::1"],
      expected: {
        reportPath: "report.json",
        port: 3000,
        hostname: "::1",
        open: false,
      },
    },
  ])("$name", ({ argv, expected }) => {
    expect(parseServeArgs(argv)).toEqual({ ok: true, args: expected });
  });

  it.each([
    { name: "引数なし", argv: [] },
    { name: "--open だけ", argv: ["--open"] },
    { name: "--host の値が無い", argv: ["report.json", "--host"] },
    { name: "--host の値が空", argv: ["report.json", "--host", ""] },
    { name: "--host= の値が空", argv: ["report.json", "--host="] },
    {
      name: "--host の直後が別のフラグ",
      argv: ["report.json", "--host", "--open"],
    },
    { name: "数字でないポート", argv: ["report.json", "abc"] },
    { name: "範囲外のポート", argv: ["report.json", "65536"] },
  ])("$name はエラー", ({ argv }) => {
    expect(parseServeArgs(argv).ok).toBe(false);
  });
});

describe("listensOnAllInterfaces の動作", () => {
  it.each([
    { hostname: "0.0.0.0", expected: true },
    { hostname: "::", expected: true },
    { hostname: "0:0:0:0:0:0:0:0", expected: true },
    { hostname: "::0", expected: true },
    { hostname: "[::]", expected: true },
    { hostname: "0", expected: true },
    { hostname: "127.0.0.1", expected: false },
    { hostname: "::1", expected: false },
    { hostname: "192.168.0.10", expected: false },
  ])("$hostname -> $expected", ({ hostname, expected }) => {
    expect(listensOnAllInterfaces(hostname)).toBe(expected);
  });
});

describe("toBrowseUrl の動作", () => {
  it.each([
    { hostname: "127.0.0.1", expected: "http://127.0.0.1:3000" },
    { hostname: "0.0.0.0", expected: "http://127.0.0.1:3000" },
    { hostname: "::", expected: "http://[::1]:3000" },
    { hostname: "0:0:0:0:0:0:0:0", expected: "http://[::1]:3000" },
    { hostname: "::1", expected: "http://[::1]:3000" },
    { hostname: "0:0:0:0:0:0:0:1", expected: "http://[::1]:3000" },
    { hostname: "[::]", expected: "http://[::1]:3000" },
    { hostname: "[::1]", expected: "http://[::1]:3000" },
    { hostname: "fe80::1%en0", expected: "http://[fe80::1]:3000" },
    { hostname: "localhost", expected: "http://localhost:3000" },
    { hostname: "192.168.0.10", expected: "http://192.168.0.10:3000" },
  ])("$hostname -> $expected", ({ hostname, expected }) => {
    expect(toBrowseUrl(hostname, 3000)).toBe(expected);
  });
});

describe("isAllowedHost の動作", () => {
  it.each([
    { host: "127.0.0.1:3000", listen: "127.0.0.1", expected: true },
    { host: "localhost:3000", listen: "127.0.0.1", expected: true },
    { host: "LOCALHOST:3000", listen: "127.0.0.1", expected: true },
    { host: "[::1]:3000", listen: "127.0.0.1", expected: true },
    { host: "evil.example:3000", listen: "127.0.0.1", expected: false },
    { host: "192.168.0.10:3000", listen: "127.0.0.1", expected: false },
    { host: "evil@localhost:3000", listen: "127.0.0.1", expected: false },
    { host: "localhost/x", listen: "127.0.0.1", expected: false },
    { host: null, listen: "127.0.0.1", expected: false },
    { host: "", listen: "127.0.0.1", expected: false },
    { host: "192.168.0.10:3000", listen: "192.168.0.10", expected: true },
    { host: "evil.example:3000", listen: "192.168.0.10", expected: false },
    { host: "[::1]:3000", listen: "0:0:0:0:0:0:0:1", expected: true },
    { host: "[fe80::1]:3000", listen: "fe80::1%en0", expected: true },
    { host: "evil.example:3000", listen: "fe80::1%en0", expected: false },
    { host: "evil.example:3000", listen: "0.0.0.0", expected: true },
    { host: "evil.example:3000", listen: "::", expected: true },
    { host: "evil.example:3000", listen: "[::]", expected: true },
  ])(
    "Host $host / listen $listen -> $expected",
    ({ host, listen, expected }) => {
      expect(isAllowedHost(host, listen)).toBe(expected);
    },
  );
});
