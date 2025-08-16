import { registerAs } from '@nestjs/config';
import Joi from 'joi';

export default registerAs('llm', () => {
  const values = {
    openai: {
      apiKey: process.env.OPENAI_API_KEY,
      assistantId: process.env.OPENAI_ASSISTANT_ID,
      systemMessageCacheTTL:
        process.env.OPENAI_SYSTEM_MESSAGE_CACHE_TTL || '5000',
    },
    claude: {
      apiKey: process.env.CLAUDE_API_KEY,
    },
  };
  // Joi validations
  const schema = Joi.object({
    openai: Joi.object({
      apiKey: Joi.string().required(),
      assistantId: Joi.string().required(),
      systemMessageCacheTTL: Joi.number().optional().default(5000),
    }),
    claude: Joi.object({
      apiKey: Joi.string().required(),
    }),
  });

  const { error } = schema.validate(values, { abortEarly: false });

  if (error) {
    throw new Error(
      `Validation failed - Is there an environment variable missing?
          ${error.message}`,
    );
  }

  return values;
});
