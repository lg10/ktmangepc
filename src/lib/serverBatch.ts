import type { NetworkConfig, RcuDevice } from "../types/index.ts";

/** 批量修改服务器表单（与单设备服务器配置字段一致） */
export interface ServerForm {
  /** 0 域名方式 / 1 IP 方式 */
  serverFlag: string;
  serverUrl: string;
  serverIp: string;
  /** type=number 输入框经 v-model 后会变成 number，故同时接受 string | number */
  serverPort: string | number;
}

export const DEFAULT_SERVER_FORM: ServerForm = {
  serverFlag: "0",
  serverUrl: "hotel.kingint.com",
  serverIp: "",
  serverPort: "9527",
};

export function isValidIpv4(value: string): boolean {
  const parts = value.trim().split(".");
  if (parts.length !== 4) return false;
  return parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) return false;
    // Rust Ipv4Addr 不接受前导零，保持一致
    if (part.length > 1 && part.startsWith("0")) return false;
    return Number(part) <= 255;
  });
}

function trimmed(value: string | number): string {
  return String(value ?? "").trim();
}

export function validateServerForm(form: ServerForm): string | null {
  const portRaw = trimmed(form.serverPort);
  if (portRaw !== "") {
    const port = Number(portRaw);
    if (!Number.isInteger(port) || port < 0 || port > 9999) {
      return "端口必须为 0-9999 的整数";
    }
  }
  if (Number(form.serverFlag) === 1) {
    if (!isValidIpv4(trimmed(form.serverIp))) return "服务器 IP 格式非法";
    return null;
  }
  const url = trimmed(form.serverUrl);
  if (!url) return "请填写服务器域名";
  if (new TextEncoder().encode(url).length > 31) {
    return "服务器域名不能超过 31 字节";
  }
  return null;
}

function defaultGateway(ip: string): string {
  const parts = ip.split(".");
  return parts.length === 4 ? `${parts[0]}.${parts[1]}.${parts[2]}.1` : "";
}

export interface BatchServerTarget {
  equipId: string;
  config: NetworkConfig;
}

/** 组装批量下发参数：各设备保留自身 IP 侧参数，服务器侧覆盖为表单值 */
export function buildBatchServerConfigs(
  devices: RcuDevice[],
  form: ServerForm
): BatchServerTarget[] {
  const serverFlag = Number(form.serverFlag);
  const portRaw = trimmed(form.serverPort);
  const serverPort = portRaw === "" ? 0 : Number(portRaw);
  const serverUrl = trimmed(form.serverUrl);
  const serverIp = trimmed(form.serverIp);
  return devices.map((d) => {
    const gateway = d.gateway && d.gateway !== "0.0.0.0" ? d.gateway : defaultGateway(d.ip);
    const mask = d.mask && d.mask !== "0.0.0.0" ? d.mask : "255.255.255.0";
    return {
      equipId: d.equipId,
      config: {
        ipFlag: d.ipFlag,
        ip: d.ip,
        mask,
        gateway,
        dns: d.dns || "223.5.5.5",
        serverFlag,
        serverUrl,
        // 域名方式下保留各设备当前 serverIp（与单设备弹窗行为一致）
        serverIp: serverFlag === 1 ? serverIp : d.serverIp,
        serverPort,
      },
    };
  });
}
