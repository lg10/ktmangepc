<script setup lang="ts">
import { reactive, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { api } from "@/lib/api";
import { useToast } from "@/components/ui/toast/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Loader2 } from "lucide-vue-next";
import {
  DEFAULT_SERVER_FORM,
  buildBatchServerConfigs,
  validateServerForm,
} from "@/lib/serverBatch";
import type { RcuDevice } from "@/types";

const props = defineProps<{ devices: RcuDevice[] }>();
const open = defineModel<boolean>("open", { default: false });

const { t } = useI18n();
const { toast } = useToast();

const form = reactive({ ...DEFAULT_SERVER_FORM });

watch(open, (v) => {
  if (v) Object.assign(form, DEFAULT_SERVER_FORM);
});

const sending = ref(false);

async function send() {
  if (!props.devices.length || sending.value) return;
  sending.value = true;
  try {
    const invalid = validateServerForm(form);
    if (invalid) {
      toast({ title: "参数有误", description: invalid, variant: "destructive" });
      return;
    }
    const targets = buildBatchServerConfigs(props.devices, form);
    let ok = 0;
    let firstError = "";
    for (const target of targets) {
      try {
        await api.sendNetworkConfig(target.equipId, target.config);
        ok += 1;
      } catch (e) {
        if (!firstError) firstError = String(e);
      }
    }
    const failed = targets.length - ok;
    if (failed === 0) {
      toast({
        title: "批量修改服务器完成",
        description: `已向 ${ok} 台设备下发`,
        variant: "success",
      });
      open.value = false;
    } else if (ok > 0) {
      toast({
        title: "部分设备下发失败",
        description: `成功 ${ok} 台，失败 ${failed} 台：${firstError}`,
        variant: "destructive",
      });
      open.value = false;
    } else {
      toast({
        title: "批量修改服务器失败",
        description: `全部 ${failed} 台失败：${firstError}`,
        variant: "destructive",
      });
    }
  } catch (e) {
    toast({ title: "批量修改服务器失败", description: String(e), variant: "destructive" });
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-w-md">
      <DialogTitle>批量修改服务器</DialogTitle>
      <p class="text-xs text-muted-foreground">
        已选 {{ props.devices.length }} 台设备
      </p>
      <p class="text-[11px] text-muted-foreground -mt-1">
        仅修改服务器侧参数，各设备 IP 侧保持各自当前值
      </p>

      <div class="grid gap-3 mt-2">
        <div class="space-y-1.5">
          <Label>{{ t("network.serverMode") }}</Label>
          <Select v-model="form.serverFlag">
            <SelectTrigger />
            <SelectContent>
              <SelectItem value="0">域名方式</SelectItem>
              <SelectItem value="1">IP 方式</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <template v-if="form.serverFlag === '0'">
          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <Label>{{ t("network.serverUrl") }}</Label>
              <Input v-model="form.serverUrl" placeholder="hotel.kingint.com" />
            </div>
            <div class="space-y-1.5">
              <Label>{{ t("network.serverPort") }}</Label>
              <Input v-model="form.serverPort" type="number" min="0" max="9999" />
            </div>
          </div>
        </template>
        <template v-else>
          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <Label>{{ t("network.serverIp") }}</Label>
              <Input v-model="form.serverIp" placeholder="192.168.1.100" />
            </div>
            <div class="space-y-1.5">
              <Label>{{ t("network.serverPort") }}</Label>
              <Input v-model="form.serverPort" type="number" min="0" max="9999" />
            </div>
          </div>
        </template>
      </div>

      <div class="flex justify-end gap-2 mt-2">
        <Button variant="ghost" @click="open = false">{{ t("common.cancel") }}</Button>
        <Button :disabled="sending || props.devices.length === 0" @click="send">
          <Loader2 v-if="sending" class="h-4 w-4 animate-spin" />
          {{ sending ? t("network.sending") : "批量下发" }}
        </Button>
      </div>
    </DialogContent>
  </Dialog>
</template>
