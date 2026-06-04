import { Router } from 'express';
import { MANAGER_AGENT_SYSTEM_PROMPT } from '../prompts/managerAgent.js';
import { getLLMClient, getModel } from '../llm.js';

const router = Router();

router.post('/', async (req, res) => {
  try {
    const { bookedTours, guestNotes, reminders, pricingConfig } = req.body;

    if (
      bookedTours === undefined ||
      guestNotes === undefined ||
      reminders === undefined ||
      pricingConfig === undefined
    ) {
      return res.status(400).json({
        error: 'bookedTours, guestNotes, reminders, and pricingConfig are all required',
      });
    }

    const llm = getLLMClient();

    const userMessage = `Du lieu cuoi ngay:

TOUR DA DAT:
${JSON.stringify(bookedTours, null, 2)}

GHI CHU KHACH HANG:
${JSON.stringify(guestNotes, null, 2)}

LOI NHAC:
${JSON.stringify(reminders, null, 2)}

BANG GIA:
${JSON.stringify(pricingConfig, null, 2)}

Hay tao bao cao tong ket cuoi ngay bang tieng Viet.`;

    const completion = await llm.chat.completions.create({
      model: getModel(),
      messages: [
        { role: 'system', content: MANAGER_AGENT_SYSTEM_PROMPT },
        { role: 'user', content: userMessage },
      ],
      temperature: 0.3,
    });

    res.json({
      summary: completion.choices[0].message.content,
    });
  } catch (error) {
    console.error('Summarize error:', error.message);
    res.status(500).json({
      error: 'Không thể tạo báo cáo tổng kết. Vui lòng thử lại sau.',
    });
  }
});

export { router as summarizeRouter };
