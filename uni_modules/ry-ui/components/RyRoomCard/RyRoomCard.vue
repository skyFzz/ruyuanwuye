<template>
	<view class="ry-room" hover-class="ry-room--hover" @tap="$emit('tap', room.id)">
		<image class="ry-room__cover" :src="room.cover" mode="aspectFill" />
		<view v-if="room.is_homestay" class="ry-room__badge">民宿</view>
		<view class="ry-room__body">
			<text class="ry-room__title">{{ room.title }}</text>
			<view class="ry-room__meta">
				<text class="ry-room__tag">{{ room.type_txt }}</text>
				<text v-if="room.area" class="ry-room__tag">{{ room.area }}㎡</text>
				<text v-if="room.metro" class="ry-room__tag">{{ room.metro }}</text>
			</view>
			<!-- 具体地址（门牌）；无 address 时回落到 区·商圈 -->
			<view class="ry-room__addr">
				<RyIcon name="map-pin" :size="26" color="#AEAEB2" />
				<text class="ry-room__addr-txt">{{ addressText }}</text>
			</view>
			<view class="ry-room__foot">
				<RyPrice :pricing="room.pricing" />
				<slot name="action" />
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { RoomListItem } from '@/shared/types/room'

const props = defineProps<{ room: RoomListItem }>()
defineEmits<{ (e: 'tap', id: number): void }>()

// 地址展示：区·街道 + 门牌；缺具体地址时回落到 area_name。
const addressText = computed(() => {
	const r = props.room
	const region = [r.district, r.subdistrict].filter(Boolean).join('·')
	if (r.address) return region ? `${region} · ${r.address}` : r.address
	return region || r.area_name
})
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.ry-room {
	background: $ry-bg-elevated;
	border-radius: $ry-radius-lg;
	overflow: hidden;
	margin-bottom: $ry-space-md;
	position: relative;
	&--hover { opacity: 0.85; }
}
.ry-room__cover {
	width: 100%;
	height: 320rpx;
	background: $ry-bg-hover;
}
.ry-room__badge {
	position: absolute;
	top: $ry-space-sm;
	left: $ry-space-sm;
	background: $ry-color-primary;
	color: #fff;
	font-size: $ry-font-sm;
	padding: 4rpx 16rpx;
	border-radius: $ry-radius-sm;
}
.ry-room__body { padding: $ry-space-md; }
.ry-room__title {
	font-size: $ry-font-lg;
	font-weight: 600;
	color: $ry-text-primary;
	display: block;
	margin-bottom: $ry-space-xs;
}
.ry-room__meta {
	display: flex;
	flex-wrap: wrap;
	gap: $ry-space-xs;
	margin-bottom: $ry-space-sm;
}
.ry-room__tag {
	font-size: $ry-font-sm;
	color: $ry-text-secondary;
	background: $ry-bg-hover;
	padding: 2rpx 14rpx;
	border-radius: $ry-radius-sm;
}
.ry-room__addr {
	display: flex;
	align-items: center;
	gap: 6rpx;
	margin-bottom: $ry-space-sm;
}
.ry-room__addr-txt {
	font-size: $ry-font-sm;
	color: $ry-text-secondary;
	flex: 1;
	overflow: hidden;
	white-space: nowrap;
	text-overflow: ellipsis;
}
.ry-room__foot {
	display: flex;
	justify-content: space-between;
	align-items: flex-end;
}
</style>
