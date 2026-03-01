import Phaser from 'phaser';

export interface GameState {
  depth: number;
  oxygen: number;
}

export interface SceneCallbacks {
  onUpdateUI: (state: GameState) => void;
  onGameOver: (depth: number, reason: string) => void;
  onEnding: (depth: number) => void;
}

export class DepthfallScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: { W: Phaser.Input.Keyboard.Key, A: Phaser.Input.Keyboard.Key, S: Phaser.Input.Keyboard.Key, D: Phaser.Input.Keyboard.Key };
  
  private oxygen: number = 100;
  private isDead: boolean = false;
  private callbacks!: SceneCallbacks;
  
  private playerLight!: Phaser.GameObjects.Light;
  private pressureOverlay!: Phaser.GameObjects.Rectangle;
  private snowEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;
  
  private jellyfishGroup!: Phaser.Physics.Arcade.Group;
  private piranha!: Phaser.Physics.Arcade.Sprite;
  
  private container!: Phaser.Physics.Arcade.Sprite;
  private timeSinceLastUI: number = 0;

  constructor() {
    super('Depthfall');
  }

  init(data: SceneCallbacks) {
    this.callbacks = data;
    this.oxygen = 100;
    this.isDead = false;
    this.timeSinceLastUI = 0;
  }

  updateCallbacks(data: SceneCallbacks) {
    this.callbacks = data;
  }

  preload() {
    // ASSET REPLACEMENT GUIDE:
    // To replace player.png (diver), jellyfish.png, or seabed.jpg:
    // 1. Place your files in client/public/assets/
    // 2. Uncomment the load.image lines below and comment out the procedural generation lines.

    // this.load.image('diver', 'assets/player.png');
    // this.load.image('jellyfish', 'assets/jellyfish.png');
    // this.load.image('seabed', 'assets/seabed.jpg');

    // AUDIO REPLACEMENT GUIDE:
    // To replace ambient.mp3 or collision.mp3:
    // 1. Place your files in client/public/assets/
    // 2. Ensure they are loaded below.
    
    this.load.audio('ambient', 'assets/ambient.mp3');
    this.load.audio('collision', 'assets/collision.mp3');

    // Procedurally generate assets if images are missing
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    
    // Diver (Replaceable with player.png)
    if (!this.textures.exists('diver')) {
      g.clear();
      g.fillStyle(0x00ffff, 1);
      g.fillCircle(12, 12, 12);
      g.fillStyle(0xffffff, 0.8);
      g.fillCircle(12, 6, 4); // Helmet visor
      g.generateTexture('diver', 24, 24);
    }
    
    // Snow particle
    g.clear();
    g.fillStyle(0xffffff, 0.6);
    g.fillCircle(2, 2, 2);
    g.generateTexture('snow', 4, 4);
    
    // Jellyfish (Replaceable with jellyfish.png)
    if (!this.textures.exists('jellyfish')) {
      g.clear();
      g.fillStyle(0xaa88ff, 0.5);
      g.beginPath();
      g.arc(20, 15, 15, Math.PI, 0);
      g.fillPath();
      g.lineStyle(2, 0xaa88ff, 0.4);
      g.moveTo(10, 15); g.lineTo(5, 40);
      g.moveTo(20, 15); g.lineTo(20, 45);
      g.moveTo(30, 15); g.lineTo(35, 40);
      g.strokePath();
      g.generateTexture('jellyfish', 40, 50);
    }

    // Piranha
    g.clear();
    g.fillStyle(0x0a0a0a, 1);
    g.fillTriangle(0, 15, 40, 0, 40, 30);
    g.fillStyle(0xff0000, 1); // Glowing eye
    g.fillCircle(10, 15, 3);
    g.generateTexture('piranha', 40, 30);

    // Container
    g.clear();
    g.fillStyle(0x00ff88, 1);
    g.fillRect(0, 0, 40, 30);
    g.lineStyle(2, 0xffffff, 0.8);
    g.strokeRect(0, 0, 40, 30);
    g.generateTexture('container', 40, 30);
  }

  create() {
    this.physics.world.setBounds(0, 0, 3000, 4000);
    this.lights.enable().setAmbientColor(0x334455);

    // Audio setup
    try {
      this.sound.play('ambient', { loop: true, volume: 0.5 });
    } catch (e) {
      console.warn("Audio context not started or file missing");
    }
    
    // Background gradient or Seabed image
    if (this.textures.exists('seabed')) {
      const bg = this.add.image(1500, 2000, 'seabed').setDisplaySize(3000, 4000).setDepth(-100);
      bg.setPipeline('Light2D');
    } else {
      const bg = this.add.rectangle(1500, 2000, 3000, 4000, 0x020510).setDepth(-100);
      bg.setPipeline('Light2D');
    }

    // Player setup
    this.player = this.physics.add.sprite(1500, 100, 'diver');
    this.player.setCollideWorldBounds(true);
    this.player.setDamping(true);
    this.player.setDrag(0.01);
    this.player.setMaxVelocity(200, 250);
    this.player.setPipeline('Light2D');
    
    this.playerLight = this.lights.addLight(1500, 100, 300, 0x00ffff, 1.5);
    
    // Input
    if (this.input.keyboard) {
        this.cursors = this.input.keyboard.createCursorKeys();
        this.wasd = this.input.keyboard.addKeys('W,A,S,D') as any;
    }

    // Camera
    this.cameras.main.startFollow(this.player, true, 0.05, 0.05);
    this.cameras.main.setBounds(0, 0, 3000, 4000);

    // Particles (Marine Snow)
    this.snowEmitter = this.add.particles(0, 0, 'snow', {
      x: { min: -1500, max: 1500 },
      y: { min: -1000, max: 1500 },
      lifespan: 6000,
      speedY: { min: -10, max: -30 }, // Floating up slightly relative to deep water
      speedX: { min: -15, max: 15 },
      scale: { min: 0.5, max: 1.5 },
      alpha: { start: 0.6, end: 0 },
      quantity: 3,
      blendMode: 'ADD'
    }).setDepth(-10);
    this.snowEmitter.startFollow(this.player);

    // Pressure Overlay (Screen space)
    this.pressureOverlay = this.add.rectangle(0, 0, 4000, 4000, 0xff0000, 0).setScrollFactor(0).setDepth(100);

    this.spawnEntities();
  }

  private spawnEntities() {
    // Jellyfish
    this.jellyfishGroup = this.physics.add.group();
    for (let i = 0; i < 40; i++) {
      const x = Phaser.Math.Between(100, 2900);
      const y = Phaser.Math.Between(300, 3500);
      const jelly = this.jellyfishGroup.create(x, y, 'jellyfish') as Phaser.Physics.Arcade.Sprite;
      jelly.setPipeline('Light2D');
      jelly.setData('startY', y);
      jelly.setData('offset', Phaser.Math.Between(0, 100));
      this.lights.addLight(x, y, 100, 0xaa88ff, 0.5);
    }

    // Piranha (Spawns deep)
    this.piranha = this.physics.add.sprite(1500, 2500, 'piranha');
    this.piranha.setPipeline('Light2D');
    this.lights.addLight(this.piranha.x, this.piranha.y, 80, 0xff0000, 1);
    
    // Container (The Truth)
    this.container = this.physics.add.sprite(1500, 3950, 'container');
    this.container.setImmovable(true);
    this.container.setPipeline('Light2D');
    this.lights.addLight(this.container.x, this.container.y, 150, 0x00ff88, 2);

    // Collisions
    this.physics.add.overlap(this.player, this.jellyfishGroup, () => this.handleDamage(10), undefined, this);
    this.physics.add.overlap(this.player, this.piranha, () => this.handleDamage(30), undefined, this);
    this.physics.add.overlap(this.player, this.container, this.triggerEnding, undefined, this);
  }

  private handleDamage(amount: number) {
    if (this.isDead) return;
    this.oxygen -= amount;
    
    // Collision feedback
    this.cameras.main.shake(200, 0.01);
    this.cameras.main.flash(100, 255, 0, 0, true);
    
    try {
      this.sound.play('collision');
    } catch (e) {}

    // Push back player slightly
    this.player.setVelocity(Phaser.Math.Between(-100, 100), -150);
  }

  private triggerEnding() {
    if (this.isDead) return;
    this.isDead = true;
    this.physics.pause();
    this.snowEmitter.pause();
    
    this.cameras.main.shake(3000, 0.02);
    
    // Glitch effect simulation
    const glitchInterval = setInterval(() => {
      this.cameras.main.setZoom(Phaser.Math.FloatBetween(0.9, 1.1));
      this.cameras.main.setAngle(Phaser.Math.FloatBetween(-2, 2));
    }, 50);

    setTimeout(() => {
      clearInterval(glitchInterval);
      this.cameras.main.fadeOut(2000, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.callbacks.onEnding(Math.floor(this.player.y));
      });
    }, 3000);
  }

  private die(reason: string) {
    if (this.isDead) return;
    this.isDead = true;
    this.physics.pause();
    this.player.setTint(0xff0000);
    this.cameras.main.fadeOut(2000, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.callbacks.onGameOver(Math.floor(this.player.y), reason);
    });
  }

  update(time: number, delta: number) {
    if (this.isDead || !this.callbacks || !this.callbacks.onUpdateUI) return;

    // Depth bounds 0 to 4000
    const depth = Math.max(0, Math.floor(this.player.y));
    
    // Oxygen Depletion (faster as you go deeper)
    this.oxygen -= delta * 0.001 * (1 + depth / 2000);
    if (this.oxygen <= 0) {
      this.die('Suffocation');
      return;
    }

    // Movement
    const accel = 400;
    if (this.cursors.left.isDown || this.wasd.A.isDown) {
      this.player.setAccelerationX(-accel);
    } else if (this.cursors.right.isDown || this.wasd.D.isDown) {
      this.player.setAccelerationX(accel);
    } else {
      this.player.setAccelerationX(0);
    }

    if (this.cursors.up.isDown || this.wasd.W.isDown) {
      this.player.setAccelerationY(-accel * 0.8); // Harder to swim up
    } else if (this.cursors.down.isDown || this.wasd.S.isDown) {
      this.player.setAccelerationY(accel * 1.2); // Easier to sink
    } else {
      this.player.setAccelerationY(100); // Natural slow sinking
    }

    // Light follows player
    this.playerLight.x = this.player.x;
    this.playerLight.y = this.player.y;

    // Ambient Lighting changes
    const ambientR = Math.max(5, 51 - (depth / 4000) * 51);
    const ambientG = Math.max(5, 68 - (depth / 4000) * 68);
    const ambientB = Math.max(10, 85 - (depth / 4000) * 85);
    this.lights.setAmbientColor(Phaser.Display.Color.GetColor(ambientR, ambientG, ambientB));

    // Pressure Overlay
    if (depth > 1500) {
      const intensity = (depth - 1500) / 2500;
      this.pressureOverlay.alpha = (Math.sin(time / 200) * 0.5 + 0.5) * intensity * 0.3;
    } else {
      this.pressureOverlay.alpha = 0;
    }

    // Entity AI
    this.jellyfishGroup.children.iterate((c) => {
      const jelly = c as Phaser.Physics.Arcade.Sprite;
      const startY = jelly.getData('startY');
      const offset = jelly.getData('offset');
      jelly.setVelocityY(Math.sin((time + offset) / 500) * 30);
      return true;
    });

    if (depth > 1000) {
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, this.piranha.x, this.piranha.y);
      if (dist < 600) {
        // Stalk
        this.physics.moveToObject(this.piranha, this.player, dist < 200 ? 300 : 80);
        this.piranha.rotation = Phaser.Math.Angle.BetweenPoints(this.piranha, this.player);
      } else {
        this.piranha.setVelocity(0, 0);
        // Teleport piranha near player occasionally if too far and very deep
        if (depth > 2000 && Math.random() < 0.005) {
          this.piranha.setPosition(this.player.x + Phaser.Math.Between(-800, 800), this.player.y + Phaser.Math.Between(-800, 800));
        }
      }
    }

    // UI Callback throttling
    this.timeSinceLastUI += delta;
    if (this.timeSinceLastUI > 100) {
      this.callbacks.onUpdateUI({ depth, oxygen: Math.max(0, this.oxygen) });
      this.timeSinceLastUI = 0;
    }
  }
}
