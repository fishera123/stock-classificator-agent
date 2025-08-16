import { registerAs } from '@nestjs/config';
import Joi from 'joi';

export default registerAs('notion', () => {
  const values = {
    apiKey: process.env.NOTION_API_KEY,
    databaseId: process.env.NOTION_DATABASE_ID,
    preMarketDatabaseId:
      process.env.NOTION_PREMARKET_DATABASE_ID ||
      process.env.NOTION_DATABASE_ID,
  };
  // Joi validations
  const schema = Joi.object({
    apiKey: Joi.string().required(),
    databaseId: Joi.string().required(),
    preMarketDatabaseId: Joi.string().required(),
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
