import { Module } from '@nestjs/common';
import { AnalyticsModule } from '../analytics/analytics.module';
import { BusinessesModule } from '../businesses/businesses.module';
import { DiscoveryModule } from '../discovery/discovery.module';
import { InvestorsModule } from '../investors/investors.module';
import { AI_PROVIDER_TOKEN } from './ai-provider.interface';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { ContextBuilderService } from './context-builder.service';
import { EcosystemAiController } from './ecosystem-ai.controller';
import { EcosystemAiService } from './ecosystem-ai.service';
import { ExternalMarketFeedsService } from './external-market-feeds.service';
import { InvestorAiController } from './investor-ai.controller';
import { InvestorAiService } from './investor-ai.service';
import { OpenAiCompatibleProvider } from './openai-compatible.provider';

@Module({
  imports: [BusinessesModule, AnalyticsModule, InvestorsModule, DiscoveryModule],
  controllers: [AiController, InvestorAiController, EcosystemAiController],
  providers: [
    ContextBuilderService,
    OpenAiCompatibleProvider,
    {
      provide: AI_PROVIDER_TOKEN,
      useExisting: OpenAiCompatibleProvider,
    },
    ExternalMarketFeedsService,
    AiService,
    InvestorAiService,
    EcosystemAiService,
  ],
  exports: [
    AiService,
    InvestorAiService,
    EcosystemAiService,
    ExternalMarketFeedsService,
    ContextBuilderService,
  ],
})
export class AiModule {}

