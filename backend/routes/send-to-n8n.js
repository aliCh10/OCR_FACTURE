const express = require('express');

module.exports = function (app) {
  app.post('/send-to-n8n', express.json({ limit: '50mb' }), async (req, res) => {
    try {
      const { webhookUrl, payload } = req.body;
      if (!webhookUrl || !payload) {
        return res.status(400).json({ error: 'Paramètres manquants: webhookUrl, payload' });
      }
      const result = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      console.log('[N8N] Response status:', result.status, 'content-type:', result.headers.get('content-type'));
      const contentType = result.headers.get('content-type') || '';
      let data;
      if (contentType.includes('application/json')) {
        data = await result.json();
      } else {
        data = await result.text();
      }
      if (!result.ok) {
        if (result.status === 404) throw new Error('Webhook n8n introuvable (404) — le workflow est-il actif ?');
        throw new Error(`n8n ${result.status}: ${JSON.stringify(data)}`);
      }
      res.json({ success: true, data });
    } catch (err) {
      console.error('[N8N] Erreur:', err.message);
      if (err.cause) {
        console.error('[N8N] Cause:', err.cause.code || err.cause.message || err.cause);
      }
      res.status(500).json({ error: err.message, cause: err.cause?.code || err.cause?.message });
    }
  });
};
