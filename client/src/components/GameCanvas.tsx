import React, { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { DepthfallScene, SceneCallbacks } from '../game/DepthfallScene';

interface GameCanvasProps extends SceneCallbacks {}

export function GameCanvas(props: GameCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);

  useEffect(() => {
    if (gameRef.current) {
      const scene = gameRef.current.scene.getScene('Depthfall') as DepthfallScene;
      if (scene) {
        scene.updateCallbacks(props);
      }
    }
  }, [props]);

  useEffect(() => {
    if (!containerRef.current) return;

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      width: window.innerWidth,
      height: window.innerHeight,
      parent: containerRef.current,
      backgroundColor: '#000000',
      physics: {
        default: 'arcade',
        arcade: {
          gravity: { x: 0, y: 0 },
          debug: false
        }
      },
      scene: [DepthfallScene]
    };

    const game = new Phaser.Game(config);
    gameRef.current = game;

    game.events.once('ready', () => {
      game.scene.start('Depthfall', props);
    });

    const handleResize = () => {
      game.scale.resize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      game.destroy(true);
      gameRef.current = null;
    };
  }, []); // Empty deps - we only want to init once. We rely on the scene storing the callbacks on init.

  return <div ref={containerRef} className="w-full h-full absolute inset-0 z-0 bg-black" />;
}
