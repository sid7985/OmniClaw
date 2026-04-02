// ═══════════════════════════════════════════════════════════════════════════
// OmniClaw — Unified CLI Entry Point
// Combining NanoClaw orchestration with claw-code system management
// ═══════════════════════════════════════════════════════════════════════════

import { Command } from 'commander';
import { Orchestrator } from './orchestrator.js';
import { BudgetTracker } from './budget-tracker.js';
import { config } from './config.js';
import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

const program = new Command();

program
  .name('omniclaw')
  .description('Super Agentic Coding System (NanoClaw + claw-code)')
  .version('1.0.0');

// ── Run Workflow ─────────────────────────────────────────────────────────

program
  .command('run')
  .description('Execute a workflow scenario')
  .argument('<scenario>', 'The testing scenario to execute')
  .option('-a, --app <path>', 'Path to the application under test')
  .option('-w, --workspace <path>', 'Workspace directory path')
  .action(async (scenario, options) => {
    const orchestrator = new Orchestrator();
    console.log(`\n🚀 \x1b[36mRunning OmniClaw Workflow:\x1b[0m ${scenario}\n`);
    
    const result = await orchestrator.runWorkflow({
      scenario,
      app: options.app,
      workspacePath: (options.workspace as string) || path.join(process.cwd(), 'workspace'),
    }, (agent: string, status: string, output?: any) => {
      const color = status === 'completed' ? '\x1b[32m' : (status === 'failed' ? '\x1b[31m' : '\x1b[33m');
      console.log(`  [${agent.toUpperCase()}] ${color}${status.toUpperCase()}\x1b[0m`);
      if (status === 'completed' && output?.reasoning) {
        console.log(`    \x1b[90mReasoning Layer: ${output.reasoning.layer} | Confidence: ${(output.reasoning.confidence * 100).toFixed(0)}%\x1b[0m`);
      }
    });

    console.log('\n\x1b[34m╔══════════════════════════════════════════════════════════════╗\x1b[0m');
    console.log(`║ Status:   ${result.status === 'passed' ? '\x1b[32mPASSED\x1b[0m' : '\x1b[31mFAILED\x1b[0m'}                                       ║`);
    console.log(`║ Duration: ${(result.totalDurationMs / 1000).toFixed(2)}s                                          ║`);
    console.log(`║ Cost:     $${result.totalCost.toFixed(4)}                                         ║`);
    console.log('\x1b[34m╚══════════════════════════════════════════════════════════════╝\x1b[0m\n');

    await orchestrator.disconnect();
    process.exit(result.status === 'passed' ? 0 : 1);
  });

// ── Setup ─────────────────────────────────────────────────────────────────

program
  .command('setup')
  .description('Initialize OmniClaw environment and dependencies')
  .action(async () => {
    console.log('\n🛠️ \x1b[36mSetting up OmniClaw Super-Stack...\x1b[0m\n');
    
    const run = (cmd: string, args: string[]) => new Promise((resolve) => {
      const child = spawn(cmd, args, { stdio: 'inherit' });
      child.on('exit', (code) => resolve(code === 0));
    });

    console.log('📦 Installing dependencies...');
    await run('npm', ['install']);

    if (!fs.existsSync('.env')) {
      console.log('📝 Creating .env from example...');
      fs.copyFileSync('.env.example', '.env');
    }

    if (!fs.existsSync('cache')) {
      console.log('📂 Creating cache directory...');
      fs.mkdirSync('cache');
    }

    console.log('\n\x1b[32mOmniClaw is ready! Populate .env and run:\x1b[0m');
    console.log('\x1b[33momniclaw build\x1b[0m (to compile everything)\n');
  });

// ── Build ─────────────────────────────────────────────────────────────────

program
  .command('build')
  .description('Compile Rust runtime and Docker containers')
  .action(async () => {
    console.log('\n🏗️ \x1b[36mBuilding OmniClaw Components...\x1b[0m\n');
    
    const run = (cmd: string, args: string[], cwd?: string) => new Promise((resolve, reject) => {
      const child = spawn(cmd, args, { stdio: 'inherit', cwd });
      child.on('exit', (code) => code === 0 ? resolve(true) : reject(new Error(`${cmd} failed`)));
    });

    try {
      console.log('🦀 [1/2] Compiling Rust runtime...');
      await run('cargo', ['build', '--release'], path.join(process.cwd(), 'runtime'));
      
      console.log('\n🐳 [2/2] Building Docker agent container...');
      await run('docker', ['build', '-t', 'omniclaw-agent:latest', '-f', 'docker/Dockerfile.agent', '.']);
      
      console.log('\n\x1b[32m✓ Build successful!\x1b[0m\n');
    } catch (err: any) {
      console.error(`\n\x1b[31m✗ Build failed:\x1b[0m ${err.message}\n`);
      process.exit(1);
    }
  });

// ── Doctor (Health Check) ───────────────────────────────────────────────

program
  .command('doctor')
  .description('Comprehensive system health check')
  .action(async () => {
    console.log('\n🩺 \x1b[36mOmniClaw System Doctor...\x1b[0m\n');
    const budget = new BudgetTracker();
    const state = budget.getState();

    const check = async (label: string, cmd: string, args: string[]) => {
      process.stdout.write(`  %-20s `.replace('%-20s', label.padEnd(20)));
      try {
        const result = spawn(cmd, args, { stdio: 'ignore' });
        return new Promise((resolve) => {
          result.on('exit', (code) => {
            if (code === 0) {
              console.log('\x1b[32m[OK]\x1b[0m');
              resolve(true);
            } else {
              console.log('\x1b[31m[FAIL]\x1b[0m');
              resolve(false);
            }
          });
          result.on('error', () => {
            console.log('\x1b[31m[MISSING]\x1b[0m');
            resolve(false);
          });
        });
      } catch {
        console.log('\x1b[31m[ERROR]\x1b[0m');
        return false;
      }
    };

    await check('Docker Engine', 'docker', ['info']);
    await check('Redis Server', 'redis-cli', ['ping']);
    await check('Ollama API', 'curl', ['-s', `${config.ollamaHost}/api/tags`]);
    await check('Rust / Cargo', 'cargo', ['--version']);
    
    console.log(`\n  Budget:             $${state.remainingUsd.toFixed(2)} remaining`);
    console.log(`  Ollama Model:       ${config.ollamaModel}`);
    console.log(`  Docker Image:       omniclaw-agent:latest\n`);
  });

// ── Test (Integration) ───────────────────────────────────────────────────

program
  .command('test')
  .description('Run a self-test of the agent pipeline')
  .action(async () => {
    console.log('\n🧪 \x1b[36mRunning OmniClaw Integration Self-Test...\x1b[0m\n');
    const orchestrator = new Orchestrator();

    const result = await orchestrator.runWorkflow({
      scenario: 'Self-test: Simple UI inspection',
      workspacePath: path.join(process.cwd(), 'tmp-test-workspace'),
    }, (agent, status) => {
      process.stdout.write(`  [${agent.toUpperCase()}] ${status.toUpperCase()}...\r`);
      if (status === 'completed' || status === 'failed') {
        const color = status === 'completed' ? '\x1b[32m' : '\x1b[31m';
        console.log(`  [${agent.toUpperCase()}] ${color}${status.toUpperCase()}\x1b[0m`.padEnd(40));
      }
    });

    console.log(`\n  Result: ${result.status === 'passed' ? '\x1b[32mPASSED\x1b[0m' : '\x1b[31mFAILED\x1b[0m'}\n`);
    await orchestrator.disconnect();
    process.exit(result.status === 'passed' ? 0 : 1);
  });

// ── Version ───────────────────────────────────────────────────────────────

program
  .command('version')
  .description('Display version information')
  .action(() => {
    console.log(`\n🦀 \x1b[36mOmniClaw v1.0.0 (Super Stack Integration)\x1b[0m`);
    console.log(`  Orchestrator: NanoClaw base (TS)`);
    console.log(`  Runtime:      claw-code base (Rust)`);
    console.log(`  Protocol:     JSON-RPC / Stdout\n`);
  });

// ── Clean ─────────────────────────────────────────────────────────────────

program
  .command('clean')
  .description('Remove caches and temporary artifacts')
  .action(() => {
    console.log('\n🧹 \x1b[36mCleaning OmniClaw Caches...\x1b[0m\n');
    if (fs.existsSync('cache/selectors.json')) {
      fs.unlinkSync('cache/selectors.json');
      console.log('✓ Selector cache removed');
    }
    if (fs.existsSync('cache/budget.json')) {
      fs.unlinkSync('cache/budget.json');
      console.log('✓ Budget state reset');
    }
    console.log('\n\x1b[32m✓ System cleaned!\x1b[0m\n');
  });

program.parse();
