<script setup lang="ts">
import { ref, watch } from "vue";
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
import { Loader2 } from "lucide-vue-next";
import { UID_LENGTH, isValidUid, sanitizeUidInput } from "@/lib/uidBatch";
import type { RcuDevice } from "@/types";

const props = defineProps<{ device: RcuDevice | null }>();
const open = defineModel<boolean>("open", { default: false });

const { t } = useI18n();
const { toast } = useToast();

const uid = ref("");
const sending = ref(false);

watch(open, (v) => {
  if (v) {
    uid.value = "";
    sending.value = false;
  }
});

function onUidInput(e: Event) {
  const el = e.target as HTMLInputElement;
  const value = sanitizeUidInput(el.value);
  el.value = value;
  uid.value = value;
}

async function send() {
  if (!props.device || sending.value) return;
  if (!isValidUid(uid.value)) {
    toast({
      title: "参数有误",
      description: "设备序列号必须为 16 位 16 进制字符串",
      variant: "destructive",
    });
    return;
  }
  sending.value = true;
  try {
    await api.sendRcuUid(props.device.equipId, uid.value);
    toast({
      title: "修改设备UID完成",
      description: `已向 ${props.device.equipId} 下发`,
      variant: "success",
    });
    open.value = false;
  } catch (e) {
    toast({ title: "修改设备UID失败", description: String(e), variant: "destructive" });
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-w-md">
      <DialogTitle>修改设备UID</DialogTitle>
      <p class="text-xs text-muted-foreground">
        {{ props.device ? `${props.device.equipId}${props.device.roomNum ? ` · 房间 ${props.device.roomNum}` : ""}` : "未选择设备" }}
      </p>

      <div class="grid gap-3 mt-2">
        <div class="space-y-1.5">
          <Label>设备序列号</Label>
          <Input
            :model-value="uid"
            class="font-mono"
            placeholder="输入 16 位 16 进制序列号"
            autocomplete="off"
            spellcheck="false"
            @input="onUidInput"
          />
          <p class="text-[11px] text-muted-foreground">
            仅支持 16 进制字符，自动转大写，最多 {{ UID_LENGTH }} 位（{{ uid.length }}/{{ UID_LENGTH }}）
          </p>
        </div>
      </div>

      <div class="flex justify-end gap-2 mt-2">
        <Button variant="ghost" @click="open = false">{{ t("common.cancel") }}</Button>
        <Button :disabled="sending || !isValidUid(uid)" @click="send">
          <Loader2 v-if="sending" class="h-4 w-4 animate-spin" />
          {{ sending ? t("network.sending") : "下发" }}
        </Button>
      </div>
    </DialogContent>
  </Dialog>
</template>
