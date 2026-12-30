import Phaser from 'phaser';
import {
  CUSTOMER_TYPES,
  getArrivalInterval,
  getPatienceDrainRate,
  QUEUE_LANES,
  selectCustomerType,
  selectQueueForArrival,
} from './queue.js';
import {
  getAbandonedXp,
  getMistakeXp,
  getServiceXp,
} from './experience.js';

export { Phaser };

const GAME_SECONDS = 60;
const PLAYER_SPEED = 540;
const SIMULATION_STEP = 0.1;
const HIT_AREA_PADDING = 12;
const ITEMS = [
  { id: 'kurma', name: 'Kurma', icon: '🌴' },
  { id: 'kolak', name: 'Kolak', icon: '🥣' },
  { id: 'gorengan', name: 'Gorengan', icon: '🥟' },
];
const CHARACTER_ASSETS = {
  front: '/character/char1-front.png',
  back: '/character/char1-back.png',
  left: '/character/char1-left.png',
  right: '/character/char1-right.png',
};

export default class KitchenScene extends Phaser.Scene {
  constructor({ initialXp, onStateChange, onFeedback, onFinished }) {
    super({ key: 'KitchenScene' });
    this.onStateChange = onStateChange;
    this.onFeedback = onFeedback;
    this.onFinished = onFinished;
    this.queues = QUEUE_LANES.map(() => []);
    this.remaining = GAME_SECONDS;
    this.score = 0;
    this.totalXp = initialXp;
    this.ordersServed = 0;
    this.combo = 0;
    this.hand = null;
    this.elapsedSeconds = 0;
    this.arrivalCountdown = 0.8 + Math.random() * 1.2;
    this.simulationAccumulator = 0;
    this.destination = null;
    this.ended = false;
  }

  preload() {
    for (const [direction, asset] of Object.entries(CHARACTER_ASSETS)) {
      this.load.image(`character-${direction}`, asset);
    }
  }

  create() {
    this.startingXp = this.totalXp;
    this.arenaLayer = this.add.container(0, 0);
    this.hitAreaLayer = this.add.container(0, 0);
    this.player = this.add
      .image(0, 0, 'character-front')
      .setOrigin(0.5, 0.82);
    this.heldItem = this.add.text(0, 0, '', {
      fontFamily: 'Segoe UI Emoji, sans-serif',
      fontSize: '22px',
    });
    this.heldItem.setOrigin(0.5);
    this.input.on('gameobjectdown', (_pointer, gameObject) => {
      const station = gameObject.getData('station');
      if (station) this.visitStation(station);
    });
    this.scale.on('resize', this.layoutArena, this);
    this.layoutArena();
    this.emitState();
    this.emitFeedback(
      'Klik meja bahan untuk mengambil menu, lalu klik antrean yang sesuai.',
    );
  }

  update(_time, frameDelta) {
    if (this.ended) return;

    const delta = Math.min(frameDelta / 1000, 0.05);
    this.remaining = Math.max(0, this.remaining - delta);
    this.elapsedSeconds = GAME_SECONDS - this.remaining;
    this.arrivalCountdown -= delta;
    this.movePlayer(delta);
    this.simulationAccumulator += delta;

    while (this.simulationAccumulator >= SIMULATION_STEP) {
      this.simulationAccumulator -= SIMULATION_STEP;
      this.tickCustomers();
    }

    if (this.arrivalCountdown <= 0) this.spawnCustomer();
    if (this.remaining <= 0) this.finishGame();
  }

  layoutArena() {
    const { width, height } = this.scale;
    if (!width || !height || !this.arenaLayer) return;

    this.width = width;
    this.height = height;
    this.interactionRange = Math.min(100, Math.max(48, width * 0.09));
    if (this.playerX === undefined) {
      this.playerX = width * 0.5;
      this.playerY = height * 0.53;
    } else {
      this.playerX *= width / (this.previousWidth || width);
      this.playerY *= height / (this.previousHeight || height);
    }
    this.previousWidth = width;
    this.previousHeight = height;

    this.arenaLayer.removeAll(true);
    this.hitAreaLayer.removeAll(true);
    this.drawFloor();
    this.drawQueueStations();
    this.drawKitchenStations();
    this.drawTrashStation();
    this.updatePlayerDisplay();
  }

  drawFloor() {
    const graphics = this.add.graphics();
    graphics.fillStyle(0xe8ecdf).fillRect(0, 0, this.width, this.height * 0.54);
    graphics.fillStyle(0xe5e1ce).fillRect(
      0,
      this.height * 0.54,
      this.width,
      this.height * 0.46,
    );
    graphics.lineStyle(1, 0xffffff, 0.2);
    for (let x = 0; x < this.width; x += 42) {
      graphics.lineBetween(x, 0, x, this.height);
    }
    for (let y = 0; y < this.height; y += 42) {
      graphics.lineBetween(0, y, this.width, y);
    }
    graphics.fillStyle(0xd0d9c7).fillRoundedRect(
      this.width * 0.07,
      this.height * 0.07,
      this.width * 0.86,
      this.height * 0.23,
      15,
    );
    this.arenaLayer.add(graphics);
    this.addLabel(
      'DAPUR UMUM PESANTREN',
      this.width * 0.5,
      17,
      Math.max(8, Math.min(11, this.width * 0.011)),
      0x536d50,
    );
  }

  drawQueueStations(addHitAreas = true) {
    QUEUE_LANES.forEach((lane, index) => {
      const line = this.queues[index];
      const order = line[0];
      const customer = order
        ? CUSTOMER_TYPES.find((type) => type.id === order.customerType)
        : null;
      const x = this.width * lane.x;
      const y = this.height * lane.y;
      const boxWidth = Math.min(150, this.width * 0.26);
      const boxHeight = Math.min(132, Math.max(104, this.height * 0.24));
      const graphics = this.add.graphics();
      graphics.fillStyle(order ? 0xfffbeb : 0xfffef7, order ? 1 : 0.78);
      graphics.lineStyle(1, order ? 0xdec77f : 0xd8d7c7, 1);
      graphics.fillRoundedRect(
        x - boxWidth / 2,
        y - boxHeight / 2,
        boxWidth,
        boxHeight,
        13,
      );
      graphics.strokeRoundedRect(
        x - boxWidth / 2,
        y - boxHeight / 2,
        boxWidth,
        boxHeight,
        13,
      );
      this.arenaLayer.add(graphics);

      this.addLabel(
        customer?.icon ?? '·',
        x,
        y - 41,
        21,
        customer ? 0x4f6348 : 0xa2a28f,
      );
      this.addLabel(
        customer?.label ?? lane.label,
        x,
        y - 23,
        8,
        0x78816f,
      );

      if (order) {
        this.addLabel(`Minta ${order.item.name}`, x, y - 8, 10, 0x405743);
        this.addLabel(order.item.icon, x, y + 10, 17, 0x405743);
        const barWidth = boxWidth * 0.68;
        const barX = x - barWidth / 2;
        const barY = y + 28;
        graphics.fillStyle(0xe5e5d6).fillRoundedRect(
          barX,
          barY,
          barWidth,
          5,
          3,
        );
        graphics.fillStyle(
          order.patience < 8 ? 0xc95d4c : 0x7c9b65,
        ).fillRoundedRect(
          barX,
          barY,
          barWidth * (order.patience / order.maxPatience),
          5,
          3,
        );
        this.addLabel(
          `${line.length} MENUNGGU`,
          x,
          y + 41,
          7,
          0x999a86,
        );
      } else {
        this.addLabel('Belum ada antrean', x, y + 1, 8, 0x99a092);
        this.addLabel('0 MENUNGGU', x, y + 20, 7, 0x999a86);
      }

      if (addHitAreas) {
        this.addStationHitArea({
          type: 'queue',
          index,
          label: lane.label,
          x: lane.x,
          y: lane.y,
        }, x, y, boxWidth, boxHeight);
      }
    });
  }

  drawKitchenStations(addHitAreas = true) {
    const stationWidth = Math.min(160, this.width * 0.26);
    const stationHeight = Math.min(80, Math.max(66, this.height * 0.15));
    ITEMS.forEach((item, index) => {
      const station = {
        ...item,
        type: 'kitchen',
        x: [0.22, 0.5, 0.78][index],
        y: 0.72,
      };
      const x = this.width * station.x;
      const y = this.height * station.y;
      const graphics = this.add.graphics();
      const active = this.hand?.id === item.id;
      graphics.fillStyle(active ? 0xf6ebca : 0xf8f6e9);
      graphics.lineStyle(1, active ? 0xb8a052 : 0xd1d2bd, 1);
      graphics.fillRoundedRect(
        x - stationWidth / 2,
        y - stationHeight / 2,
        stationWidth,
        stationHeight,
        13,
      );
      graphics.strokeRoundedRect(
        x - stationWidth / 2,
        y - stationHeight / 2,
        stationWidth,
        stationHeight,
        13,
      );
      this.arenaLayer.add(graphics);
      this.addLabel(item.icon, x, y - 16, 23, 0x405743);
      this.addLabel(item.name, x, y + 7, 11, 0x4a5b41);
      this.addLabel(`MEJA BAHAN 0${index + 1}`, x, y + 23, 7, 0x989987);
      if (addHitAreas) {
        this.addStationHitArea(station, x, y, stationWidth, stationHeight);
      }
    });
  }

  drawTrashStation(addHitArea = true) {
    const x = this.width * 0.075;
    const y = this.height * 0.55;
    const boxWidth = Math.max(54, this.width * 0.08);
    const boxHeight = 52;
    const graphics = this.add.graphics();
    graphics.fillStyle(0xf1f0e5).lineStyle(1, 0xd1d2bd, 1);
    graphics.fillRoundedRect(
      x - boxWidth / 2,
      y - boxHeight / 2,
      boxWidth,
      boxHeight,
      11,
    );
    graphics.strokeRoundedRect(
      x - boxWidth / 2,
      y - boxHeight / 2,
      boxWidth,
      boxHeight,
      11,
    );
    this.arenaLayer.add(graphics);
    this.addLabel('🗑️', x, y - 7, 19, 0x536d50);
    this.addLabel('TONG SAMPAH', x, y + 14, 6, 0x939587);
    if (addHitArea) {
      this.addStationHitArea(
        { type: 'trash', id: 'trash', x: 0.075, y: 0.55 },
        x,
        y,
        boxWidth,
        boxHeight,
      );
    }
  }

  addStationHitArea(station, x, y, width, height) {
    const hitWidth = width + HIT_AREA_PADDING;
    const hitHeight = height + HIT_AREA_PADDING;
    const hitArea = this.add.zone(x, y, hitWidth, hitHeight);
    hitArea.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, hitWidth, hitHeight),
      Phaser.Geom.Rectangle.Contains,
    );
    hitArea.setData('station', station);
    hitArea.setDepth(10);
    hitArea.on('pointerover', () => this.input.setDefaultCursor('pointer'));
    hitArea.on('pointerout', () => this.input.setDefaultCursor('default'));
    this.hitAreaLayer.add(hitArea);
  }

  addLabel(text, x, y, fontSize, color) {
    const label = this.add.text(x, y, text, {
      color: `#${color.toString(16).padStart(6, '0')}`,
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: `${fontSize}px`,
      fontStyle: 'bold',
      align: 'center',
    });
    label.setOrigin(0.5);
    this.arenaLayer.add(label);
    return label;
  }

  visitStation(station) {
    if (this.ended) return;
    const target = this.getStationPosition(station);
    if (Phaser.Math.Distance.Between(
      this.playerX,
      this.playerY,
      target.x,
      target.y,
    ) <= this.interactionRange) {
      this.destination = null;
      this.interactAtStation(station);
      return;
    }

    this.destination = station;
    this.emitFeedback(`Karakter berjalan ke ${this.stationLabel(station)}.`);
  }

  getStationPosition(station) {
    return { x: station.x * this.width, y: station.y * this.height };
  }

  stationLabel(station) {
    if (station.type === 'queue') return station.label.toLowerCase();
    if (station.type === 'trash') return 'tong sampah';
    return `meja ${station.name}`;
  }

  movePlayer(delta) {
    if (!this.destination) return;

    const target = this.getStationPosition(this.destination);
    const dx = target.x - this.playerX;
    const dy = target.y - this.playerY;
    const distance = Math.hypot(dx, dy);
    if (distance <= this.interactionRange) {
      const station = this.destination;
      this.destination = null;
      this.interactAtStation(station);
      return;
    }

    const direction =
      Math.abs(dx) > Math.abs(dy)
        ? dx < 0
          ? 'left'
          : 'right'
        : dy < 0
          ? 'back'
          : 'front';
    this.player.setTexture(`character-${direction}`);

    const travel = Math.min(
      PLAYER_SPEED * delta,
      distance - this.interactionRange,
    );
    this.playerX += (dx / distance) * travel;
    this.playerY += (dy / distance) * travel;
    if (distance - this.interactionRange <= travel) {
      const station = this.destination;
      this.destination = null;
      this.interactAtStation(station);
    }
    this.updatePlayerDisplay();
  }

  updatePlayerDisplay() {
    if (!this.player) return;
    const characterSize = Math.min(84, Math.max(50, this.width * 0.12));
    this.player.setPosition(this.playerX, this.playerY);
    this.player.setDisplaySize(characterSize, characterSize * 1.22);
    this.heldItem
      .setText(this.hand?.icon ?? '')
      .setPosition(this.playerX, this.playerY - characterSize * 1.05);
  }

  interactAtStation(station) {
    if (station.type === 'kitchen') {
      if (this.hand) {
        this.emitFeedback(`Tangan masih membawa ${this.hand.name}. Antarkan dulu ke antrean.`);
        return;
      }
      this.hand = ITEMS.find((item) => item.id === station.id);
      this.renderStations();
      this.emitFeedback(`${station.name} siap diantarkan. Cari antrean yang memesan menu ini!`);
      return;
    }

    if (station.type === 'trash') {
      if (!this.hand) {
        this.emitFeedback('Tong sampah digunakan untuk membuang menu yang tidak diperlukan.');
        return;
      }
      const discarded = this.hand.name;
      this.hand = null;
      this.combo = 0;
      this.renderStations();
      this.emitFeedback(`${discarded} dibuang. Silakan ambil menu yang benar.`);
      this.emitState();
      return;
    }

    const order = this.queues[station.index][0];
    if (!order) {
      this.emitFeedback(`${station.label} sedang kosong. Coba lagi saat ada pelanggan datang.`);
      return;
    }
    if (!this.hand) {
      this.emitFeedback('Ambil menu dari meja bahan sebelum melayani.');
      return;
    }
    if (this.hand.id !== order.item.id) {
      const xpPenalty = getMistakeXp(order.customerType);
      this.score = Math.max(0, this.score - 5);
      this.applyExperience(-xpPenalty);
      this.combo = 0;
      this.emitFeedback(`${station.label} minta ${order.item.name}; -${xpPenalty} XP dan -5 poin.`);
      this.emitState();
      return;
    }

    const quickTip = order.patience / order.maxPatience > 0.7;
    const xpEarned = getServiceXp(order.customerType, quickTip);
    this.combo += 1;
    const comboBonus = this.combo % 3 === 0 ? 5 : 0;
    this.score += 10 + (quickTip ? 5 : 0) + comboBonus;
    this.applyExperience(xpEarned);
    this.ordersServed += 1;
    this.hand = null;
    this.queues[station.index].shift();
    this.renderStations();
    this.emitFeedback(
      comboBonus > 0
        ? `${station.label} terlayani! +${xpEarned} XP · Combo ${this.combo}.`
        : `${station.label} terlayani! +${xpEarned} XP.`,
    );
    this.emitState();
  }

  renderStations() {
    if (!this.arenaLayer) return;
    this.arenaLayer.removeAll(true);
    this.drawFloor();
    this.drawQueueStations(false);
    this.drawKitchenStations(false);
    this.drawTrashStation(false);
    this.updatePlayerDisplay();
  }

  applyExperience(delta) {
    this.totalXp = Math.max(0, this.totalXp + delta);
  }

  spawnCustomer() {
    const laneIndex = selectQueueForArrival();
    const customerType = selectCustomerType();
    const customer = CUSTOMER_TYPES.find((type) => type.id === customerType);
    const item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
    this.queues[laneIndex].push({
      id: `${Date.now()}-${Math.random()}`,
      customerType,
      item,
      patience: 24,
      maxPatience: 24,
    });
    this.arrivalCountdown = getArrivalInterval();
    this.renderStations();
    this.emitFeedback(`${customer.label} datang ke ${QUEUE_LANES[laneIndex].label} dan menunggu pesanan.`);
  }

  tickCustomers() {
    let expiredCustomers = 0;
    let abandonedXp = 0;
    const patienceDelta =
      SIMULATION_STEP * getPatienceDrainRate(this.elapsedSeconds);

    this.queues = this.queues.map((line) =>
      line.filter((customer) => {
        customer.patience = Math.max(
          0,
          customer.patience - patienceDelta,
        );
        if (customer.patience > 0) return true;
        expiredCustomers += 1;
        abandonedXp += getAbandonedXp(customer.customerType);
        return false;
      }),
    );

    if (expiredCustomers > 0) {
      this.score = Math.max(0, this.score - expiredCustomers * 5);
      this.applyExperience(-abandonedXp);
      this.combo = 0;
      this.emitFeedback(
        expiredCustomers === 1
          ? `Seorang pelanggan kehabisan sabar. -${abandonedXp} XP dan -5 poin.`
          : `${expiredCustomers} pelanggan kehabisan sabar. -${abandonedXp} XP dan -${expiredCustomers * 5} poin.`,
      );
    }
    this.renderStations();
    this.emitState();
  }

  emitState() {
    this.onStateChange?.({
      score: this.score,
      totalXp: this.totalXp,
      remaining: this.remaining,
      ordersServed: this.ordersServed,
      combo: this.combo,
      patienceDrainRate: getPatienceDrainRate(this.elapsedSeconds),
    });
  }

  emitFeedback(message) {
    this.onFeedback?.(message, this.combo);
  }

  finishGame() {
    if (this.ended) return;
    this.ended = true;
    this.onFinished?.({
      score: this.score,
      experienceDelta: this.totalXp - this.startingXp,
      ordersServed: this.ordersServed,
      durationSeconds: GAME_SECONDS,
    });
  }
}
