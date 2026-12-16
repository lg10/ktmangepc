import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SERVER_FORM,
  buildBatchServerConfigs,
  isValidIpv4,
  validateServerForm,
} from "./serverBatch.ts";
import type { RcuDevice } from "../types/index.ts";

function device(overrides: Partial<RcuDevice> = {}): RcuDevice {
  return {
    equipId: "0001007F1901C131",
    roomNum: "101",
    roomTypeName: "",
    buildName: "",
    floorName: "",
    rcuMac: "AA:BB:CC:DD:EE:FF",
    equipmentModel: "MC9600",
    version: "1.0.0",
    author: "",
    baseNum: "",
    network: "",
    ip: "192.168.1.50",
    server: "",
    runServer: "",
    ipFlag: 1,
    mask: "255.255.255.0",
    gateway: "192.168.1.1",
    dns: "223.5.5.5",
    serverFlag: 0,
    serverUrl: "old.example.com",
    serverIp: "10.0.0.8",
    serverPort: 9527,
    count: "正常",
    lastSeen: 0,
    ...overrides,
  };
}

test("默认服务器表单合法", () => {
  assert.equal(validateServerForm({ ...DEFAULT_SERVER_FORM }), null);
});

test("域名方式校验域名非空且不超过 31 字节", () => {
  assert.equal(
    validateServerForm({ ...DEFAULT_SERVER_FORM, serverUrl: "a".repeat(31) }),
    null
  );
  assert.match(
    validateServerForm({ ...DEFAULT_SERVER_FORM, serverUrl: "a".repeat(32) }) ?? "",
    /31/
  );
  // 中文按 UTF-8 字节计数：11 个汉字 = 33 字节
  assert.match(
    validateServerForm({ ...DEFAULT_SERVER_FORM, serverUrl: "服".repeat(11) }) ?? "",
    /31/
  );
  assert.notEqual(
    validateServerForm({ ...DEFAULT_SERVER_FORM, serverUrl: "   " }),
    null
  );
});

test("IP 方式校验服务器 IP 格式", () => {
  const ipForm = {
    ...DEFAULT_SERVER_FORM,
    serverFlag: "1",
    serverIp: "10.0.0.1",
  };
  assert.equal(validateServerForm(ipForm), null);
  assert.notEqual(validateServerForm({ ...ipForm, serverIp: "" }), null);
  assert.notEqual(validateServerForm({ ...ipForm, serverIp: "10.0.0" }), null);
  assert.notEqual(validateServerForm({ ...ipForm, serverIp: "10.0.0.256" }), null);
  assert.notEqual(validateServerForm({ ...ipForm, serverIp: "10.0.0.01" }), null);
});

test("isValidIpv4 边界值", () => {
  assert.equal(isValidIpv4("0.0.0.0"), true);
  assert.equal(isValidIpv4("255.255.255.255"), true);
  assert.equal(isValidIpv4(" 192.168.1.1 "), true);
  assert.equal(isValidIpv4("192.168.1.1.1"), false);
  assert.equal(isValidIpv4("192.168.-1.1"), false);
  assert.equal(isValidIpv4("abc"), false);
});

test("端口输入框为 type=number 时 v-model 会给出数字，校验与组装仍正常", () => {
  const form = { ...DEFAULT_SERVER_FORM, serverPort: 8888 };
  assert.equal(validateServerForm(form), null);

  const [target] = buildBatchServerConfigs([device()], form);
  assert.equal(target.config.serverPort, 8888);
});

test("端口校验范围 0-9999，空值按 0 处理", () => {
  for (const serverPort of ["0", "9527", "9999", ""]) {
    assert.equal(
      validateServerForm({ ...DEFAULT_SERVER_FORM, serverPort }),
      null,
      `端口 ${serverPort} 应合法`
    );
  }
  for (const serverPort of ["10000", "-1", "12.5", "abc"]) {
    assert.notEqual(
      validateServerForm({ ...DEFAULT_SERVER_FORM, serverPort }),
      null,
      `端口 ${serverPort} 应非法`
    );
  }
});

test("域名方式：各设备保留自身 IP 侧参数与当前 serverIp，只覆盖服务器域名与端口", () => {
  const a = device({ equipId: "A", ip: "192.168.1.50", serverIp: "10.0.0.8" });
  const b = device({
    equipId: "B",
    ip: "192.168.1.60",
    ipFlag: 0,
    mask: "255.255.0.0",
    gateway: "192.168.0.1",
    dns: "8.8.8.8",
    serverIp: "10.0.0.9",
  });

  const targets = buildBatchServerConfigs([a, b], {
    ...DEFAULT_SERVER_FORM,
    serverFlag: "0",
    serverUrl: "new.example.com",
    serverPort: "8888",
  });

  assert.deepEqual(targets, [
    {
      equipId: "A",
      config: {
        ipFlag: 1,
        ip: "192.168.1.50",
        mask: "255.255.255.0",
        gateway: "192.168.1.1",
        dns: "223.5.5.5",
        serverFlag: 0,
        serverUrl: "new.example.com",
        serverIp: "10.0.0.8",
        serverPort: 8888,
      },
    },
    {
      equipId: "B",
      config: {
        ipFlag: 0,
        ip: "192.168.1.60",
        mask: "255.255.0.0",
        gateway: "192.168.0.1",
        dns: "8.8.8.8",
        serverFlag: 0,
        serverUrl: "new.example.com",
        serverIp: "10.0.0.9",
        serverPort: 8888,
      },
    },
  ]);
});

test("IP 方式：所有设备统一使用表单服务器 IP", () => {
  const a = device({ equipId: "A", serverIp: "10.0.0.8" });
  const b = device({ equipId: "B", serverIp: "10.0.0.9" });

  const targets = buildBatchServerConfigs([a, b], {
    ...DEFAULT_SERVER_FORM,
    serverFlag: "1",
    serverIp: " 172.16.0.10 ",
    serverPort: "9527",
  });

  assert.equal(targets.length, 2);
  for (const target of targets) {
    assert.equal(target.config.serverFlag, 1);
    assert.equal(target.config.serverIp, "172.16.0.10");
    assert.equal(target.config.serverPort, 9527);
  }
});

test("设备缺失或为 0.0.0.0 的 IP 侧参数按单设备规则回填", () => {
  const d = device({
    equipId: "A",
    ip: "192.168.34.25",
    gateway: "0.0.0.0",
    mask: "0.0.0.0",
    dns: "",
  });

  const [target] = buildBatchServerConfigs([d], { ...DEFAULT_SERVER_FORM });

  assert.equal(target.config.gateway, "192.168.34.1");
  assert.equal(target.config.mask, "255.255.255.0");
  assert.equal(target.config.dns, "223.5.5.5");
});
