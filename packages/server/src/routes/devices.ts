import { Router, Request, Response } from 'express';
import * as DeviceModel from '../models/Device.js';

export const devicesRouter = Router();

// GET /api/devices — 设备列表
devicesRouter.get('/devices', (_req: Request, res: Response) => {
  try {
    const devices = DeviceModel.listDevices();
    res.json(devices);
  } catch (err) {
    console.error('GET /devices error:', err);
    res.status(500).json({ error: '获取设备列表失败' });
  }
});
