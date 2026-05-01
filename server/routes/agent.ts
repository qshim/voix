import { Router } from 'express';
import { applyValidationSuggestions, streamAgentResponse } from '../services/openai.js';

export const agentRouter = Router();

agentRouter.post('/stream', async (req, res) => {
  try {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const stream = streamAgentResponse({
      ...req.body,
      conversationHistory: req.body?.conversationHistory || [],
    });

    for await (const chunk of stream) {
      res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
    }

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (error: any) {
    console.error('Agent error:', error);
    res.status(500).json({ error: error.message });
  }
});

agentRouter.post('/apply-validation', async (req, res) => {
  try {
    const result = await applyValidationSuggestions(req.body);
    res.json(result);
  } catch (error: any) {
    console.error('Apply validation error:', error);
    res.status(500).json({ error: error.message });
  }
});
